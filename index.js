const fs = require('fs');
const http = require('http');
const QRCode = require('qrcode');
const { default: makeWASocket, useMultiFileAuthState, DisconnectReason, Browsers } = require('@whiskeysockets/baileys');
const pino = require('pino');
const { responderComando, getCfg } = require('./comandos');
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
    const raw = await redisCmd(['GET', 'whatsapp_sessao_b64']);
    if (!raw) return;
    try {
        const arquivos = JSON.parse(raw);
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
            await redisCmd(['SET', 'whatsapp_sessao_b64', JSON.stringify(arquivos)]);
        } catch {}
    }, 5000);
}

let qrDataUrl = '';
let statusTexto = '⏳ Iniciando servidor... Aguarde 4 segundos.';

http.createServer(async (req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    if (req.url === '/reset') {
        fs.rmSync('./sessao', { recursive: true, force: true });
        await redisCmd(['DEL', 'whatsapp_sessao_b64']);
        qrDataUrl = '';
        statusTexto = '🔄 Sessão limpa na nuvem! Gerando QR Code...';
        res.end('<body style="background:#111;color:#ff0;text-align:center;font-family:sans-serif;padding-top:60px"><h2>🔄 Sessão limpa! Gerando novo QR Code...</h2><script>setTimeout(()=>location.href="/",4000)</script></body>');
        setTimeout(() => process.exit(0), 500);
        return;
    }
    if (qrDataUrl) {
        res.end(`<body style="background:#111;color:#fff;text-align:center;font-family:sans-serif;padding-top:40px"><h2>📲 Escaneie o QR Code no WhatsApp</h2><img src="${qrDataUrl}" style="width:280px;height:280px;border:12px solid #fff;border-radius:12px;margin:20px auto"/><p>A página atualiza sozinha a cada 15s.</p><script>setTimeout(()=>location.reload(),15000);</script></body>`);
    } else {
        const autoRefresh = statusTexto.includes('✅') ? '' : '<script>setTimeout(()=>location.reload(),4000)</script>';
        res.end(`<body style="background:#111;color:#0f0;text-align:center;font-family:sans-serif;padding-top:60px"><h1>${statusTexto}</h1><p style="color:#aaa">☁️ Cofre Upstash Redis: ${UPSTASH_URL ? 'Ativo' : 'Não configurado'}</p><p style="margin-top:25px"><a href="/reset" style="color:#ff5555">Forçar novo QR Code</a></p>${autoRefresh}</body>`);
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
        browser: Browsers.macOS('Desktop'),
        printQRInTerminal: false,
        syncFullHistory: false,
        shouldSyncHistoryMessage: () => false,
        maxMsgRetryCount: 2,
        connectTimeoutMs: 60000,
        defaultQueryTimeoutMs: 0,
        keepAliveIntervalMs: 25000,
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
            console.log('📲 Novo QR Code gerado!');
        }
        if (connection === 'close') {
            const code = lastDisconnect?.error?.output?.statusCode;
            statusTexto = `⚠️ Desconectado (${code || 'rede'}). Reconectando...`;
            if (code === DisconnectReason.loggedOut) {
                fs.rmSync('./sessao', { recursive: true, force: true });
                await redisCmd(['DEL', 'whatsapp_sessao_b64']);
            }
            setTimeout(() => iniciar(), 3000);
        } else if (connection === 'open') {
            qrDataUrl = '';
            statusTexto = '✅ Bot Online e Blindado na Nuvem!';
            agendarBackupUpstash();
            console.log('✅ Bot conectado e salvo no Upstash Redis!');
        }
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
                        await sock.sendMessage(id, { text: `🔐 *NINGUÉM SAI!* @${num} foi puxado de volta!`, mentions: [userJid] });
                        continue;
                    } catch {}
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
        } catch (e) { console.error(e.message); }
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
                        db.placar[voter] = (db.placar[voter] || 0) + 10;
                        salvarDB();
                        await sock.sendMessage(qz.from, { text: `🎯 *QUIZ RESPONDIDO!*\n👤 @${voter.split('@').at(0)} clicou e ganhou *+10 pontos*!\n✅ *Certa:* ${qz.opcaoCerta}`, mentions: [voter] });
                    }
                }
            }
        }
    });

    sock.ev.on('messages.upsert', async (upsert) => {
        for (const msg of (upsert.messages || [])) {
            if (!msg || !msg.message) continue;
            await responderComando(sock, msg);
        }
    });
}

iniciar();
