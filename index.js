const fs = require('fs');
const zlib = require('zlib');
const http = require('http');
const QRCode = require('qrcode');
const { default: makeWASocket, useMultiFileAuthState, DisconnectReason, Browsers } = require('@whiskeysockets/baileys');
const pino = require('pino');
const { responderComando, getCfg, checarAutoPv } = require('./comandos');
const { gerarImagemMenu } = require('./config');
const { quizEnquetes } = require('./extras');
const { db, salvarDB } = require('./database');

const UPSTASH_URL = process.env.UPSTASH_REDIS_REST_URL;
const UPSTASH_TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN;

async function redisCmd(args) {
    if (!UPSTASH_URL || !UPSTASH_TOKEN) return null;
    try {
        const res = await fetch(UPSTASH_URL, {
            method: 'POST',
            headers: { Authorization: `Bearer ${UPSTASH_TOKEN}`, 'Content-Type': 'application/json' },
            body: JSON.stringify(args)
        });
        const data = await res.json();
        return data.result;
    } catch { return null; }
}

async function restaurarSessaoUpstash() {
    if (!UPSTASH_URL || !UPSTASH_TOKEN) return;
    const raw = await redisCmd(['GET', 'whatsapp_sessao_gz']);
    if (!raw) return;
    try {
        const jsonStr = zlib.gunzipSync(Buffer.from(raw, 'base64')).toString('utf8');
        const arquivos = JSON.parse(jsonStr);
        fs.mkdirSync('./sessao', { recursive: true });
        for (const [nome, b64] of Object.entries(arquivos)) {
            fs.writeFileSync('./sessao/' + nome, Buffer.from(b64, 'base64'));
        }
        console.log('☁️ Sessão leve restaurada do Upstash Redis!');
    } catch {}
}

let timerBackup = null;
function agendarBackupUpstash() {
    if (!UPSTASH_URL || !UPSTASH_TOKEN) return;
    clearTimeout(timerBackup);
    timerBackup = setTimeout(async () => {
        try {
            if (!fs.existsSync('./sessao')) return;
            const arquivos = {};
            for (const nome of fs.readdirSync('./sessao')) {
                if (nome === 'creds.json' || nome.startsWith('app-state-sync-key') || nome.startsWith('sender-key')) {
                    arquivos[nome] = fs.readFileSync('./sessao/' + nome).toString('base64');
                }
            }
            const gz = zlib.gzipSync(JSON.stringify(arquivos)).toString('base64');
            await redisCmd(['SET', 'whatsapp_sessao_gz', gz]);
        } catch {}
    }, 5000);
}

let qrDataUrl = '';
let statusTexto = '⏳ Iniciando servidor blindado... Aguarde 4s.';

http.createServer(async (req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    if (req.url === '/reset') {
        fs.rmSync('./sessao', { recursive: true, force: true });
        await redisCmd(['DEL', 'whatsapp_sessao_gz']);
        qrDataUrl = '';
        statusTexto = '🔄 Sessão limpa! Gerando novo QR Code...';
        res.end('<body style="background:#0b0f19;color:#00f2fe;text-align:center;font-family:sans-serif;padding-top:60px"><h2>🔄 Sessão limpa! Gerando QR Code...</h2><script>setTimeout(()=>location.href="/",4000)</script></body>');
        setTimeout(() => process.exit(0), 500);
        return;
    }
    if (qrDataUrl) {
        res.end(`<body style="background:#0b0f19;color:#fff;text-align:center;font-family:sans-serif;padding-top:40px"><h2>⚡ Escaneie o QR Code no WhatsApp</h2><img src="${qrDataUrl}" style="width:280px;height:280px;border:12px solid #00f2fe;border-radius:16px;margin:20px auto"/><p>Atualiza automaticamente a cada 15s.</p><script>setTimeout(()=>location.reload(),15000);</script></body>`);
    } else {
        const autoRefresh = statusTexto.includes('✅') ? '' : '<script>setTimeout(()=>location.reload(),4000)</script>';
        res.end(`<body style="background:#0b0f19;color:#00ff88;text-align:center;font-family:sans-serif;padding-top:60px"><h1>${statusTexto}</h1><p style="color:#8892b0">☁️ Cofre Upstash GZIP: ${UPSTASH_URL ? 'Ativo & Blindado' : 'Não configurado'}</p><p style="margin-top:25px"><a href="/reset" style="color:#ff5555">Forçar novo QR Code</a></p>${autoRefresh}</body>`);
    }
}).listen(process.env.PORT || 10000);

async function obterFotoUser(sock, jid) {
    try {
        const url = await sock.profilePictureUrl(jid, 'image');
        if (url) return { url };
    } catch {}
    return await gerarImagemMenu();
}

async function iniciar() {
    await restaurarSessaoUpstash();
    const { state, saveCreds } = await useMultiFileAuthState('./sessao');

    const sock = makeWASocket({
        logger: pino({ level: 'silent' }),
        auth: state,
        browser: Browsers.ubuntu('Chrome'),
        printQRInTerminal: false,
        syncFullHistory: false,
        shouldSyncHistoryMessage: () => false,
        getMessage: async () => undefined,
        maxMsgRetryCount: 2,
        connectTimeoutMs: 60000,
        defaultQueryTimeoutMs: 0,
        keepAliveIntervalMs: 20000,
        markOnlineOnConnect: true
    });

    sock.ev.on('creds.update', async () => {
        await saveCreds();
        agendarBackupUpstash();
    });

    sock.ev.on('connection.update', async (update) => {
        const { connection, lastDisconnect, qr } = update;
        if (qr) {
            qrDataUrl = await QRCode.toDataURL(qr);
            statusTexto = '📲 QR Code aguardando leitura...';
        }
        if (connection === 'close') {
            const code = lastDisconnect?.error?.output?.statusCode;
            statusTexto = `⚠️ Reconectando (${code || 'rede'})...`;
            if (code === DisconnectReason.loggedOut) {
                fs.rmSync('./sessao', { recursive: true, force: true });
                await redisCmd(['DEL', 'whatsapp_sessao_gz']);
            }
            setTimeout(() => iniciar(), 3000);
        } else if (connection === 'open') {
            qrDataUrl = '';
            statusTexto = '✅ Bot Online e Blindado 24/7!';
            agendarBackupUpstash();
            console.log('✅ Bot conectado e blindado no Upstash!');
        }
    });

    // Monitoramento de chamada para !trancarcall on
    sock.ev.on('call', async (calls) => {
        try {
            for (const c of (calls || [])) {
                if (c.isGroup && c.chatId && getCfg(c.chatId).trancarcall) {
                    const num = (c.from || '').split('@').at(0).split(':').at(0);
                    if (c.status === 'terminate' || c.status === 'reject' || c.status === 'timeout') {
                        await sock.sendMessage(c.chatId, {
                            text: `🔐 *CHAMADA TRANCADA ATIVA!*\n⚠️ @${num} saiu/recusou a chamada do grupo! *Só é permitido entrar, ninguém sai!* Retorne imediatamente.`,
                            mentions: [c.from]
                        }).catch(() => {});
                    }
                }
            }
        } catch {}
    });

    sock.ev.on('group-participants.update', async (ev) => {
        try {
            const { id, participants, action, author } = ev;
            const cfg = getCfg(id);
            for (const p of (participants || [])) {
                const userJid = typeof p === 'string' ? p : (p.id || p.jid || p.phoneNumber || '');
                if (!userJid) continue;
                const num = userJid.split('@').at(0).split(':').at(0);
                if (action === 'remove' && cfg.trancarcall && (!author || author === userJid)) {
                    try {
                        await sock.groupParticipantsUpdate(id, [userJid], 'add');
                        await sock.sendMessage(id, { text: `🔐 *CHAMADA/SALA TRANCADA!* @${num} tentou sair e foi puxado de volta! *Só entra, ninguém sai!*`, mentions: [userJid] });
                        continue;
                    } catch {
                        try {
                            const code = await sock.groupInviteCode(id);
                            await sock.sendMessage(userJid, { text: `🔐 *CHAMADA TRANCADA!* Você saiu do grupo enquanto a sala estava trancada. Retorne agora:\nhttps://whatsapp.com{code}` });
                        } catch {}
                    }
                }
                const foto = await obterFotoUser(sock, userJid);
                if (action === 'add' && cfg.bemvindo) {
                    await sock.sendMessage(id, { image: foto, caption: cfg.textoBemVindo.replace(/@user/gi, '@' + num), mentions: [userJid] });
                } else if (action === 'remove' && cfg.bemvindo) {
                    await sock.sendMessage(id, { image: foto, caption: cfg.textoDespedida.replace(/@user/gi, '@' + num), mentions: [userJid] });
                } else if (action === 'promote') {
                    await sock.sendMessage(id, { image: foto, caption: cfg.textoPromover.replace(/@user/gi, '@' + num), mentions: [userJid] });
                } else if (action === 'demote') {
                    await sock.sendMessage(id, { image: foto, caption: cfg.textoRebaixar.replace(/@user/gi, '@' + num), mentions: [userJid] });
                }
            }
        } catch {}
    });

    sock.ev.on('messages.update', async (updates) => {
        for (const { key, update } of updates) {
            if (update.pollUpdates && quizEnquetes.has(key.id)) {
                const qz = quizEnquetes.get(key.id);
                if (qz.resolvida) continue;
                for (const pu of update.pollUpdates) {
                    const voter = pu.pollUpdateMessageKey?.participant || key.participant;
                    const votos = pu.vote?.selectedOptions || [];
                    if (voter && votos.length) {
                        qz.resolvida = true;
                        db.placar[voter] = (db.placar[voter] || 0) + 20;
                        salvarDB();
                        await sock.sendMessage(qz.from, { text: `🎯 *QUIZ RESPONDIDO!*\n👤 @${voter.split('@').at(0)} ganhou *+20 pontos*!\n✅ *Certa:* ${qz.opcaoCerta}`, mentions: [voter] });
                    }
                }
            }
        }
    });

    sock.ev.on('messages.upsert', async (upsert) => {
