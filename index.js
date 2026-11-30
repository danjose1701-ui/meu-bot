const fs = require('fs');
const http = require('http');
const { default: makeWASocket, useMultiFileAuthState, DisconnectReason, Browsers } = require('@whiskeysockets/baileys');
const pino = require('pino');
const { responderComando, getCfg } = require('./comandos');
const { gerarImagemMenu } = require('./config');
const { quizEnquetes } = require('./extras');
const { db, salvarDB } = require('./database');

let qrAtual = '';
let statusTexto = '⏳ Gerando QR Code... Aguarde 4 segundos.';

http.createServer((req, res) => {
    if (req.url === '/creds.json') {
        if (fs.existsSync('./sessao/creds.json')) {
            res.writeHead(200, { 'Content-Type': 'application/json', 'Content-Disposition': 'attachment; filename="creds.json"' });
            return res.end(fs.readFileSync('./sessao/creds.json'));
        }
        res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
        return res.end('Ainda nao conectado. Escaneie o QR Code primeiro.');
    }
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    if (req.url === '/reset') {
        fs.rmSync('./sessao', { recursive: true, force: true });
        qrAtual = '';
        statusTexto = '🔄 Sessão limpa! Gerando novo QR Code...';
        res.end('<body style="background:#111;color:#ff0;text-align:center;font-family:sans-serif;padding-top:60px"><h2>🔄 Sessão limpa! Voltando para o QR Code...</h2><script>setTimeout(()=>location.href="/",4000)</script></body>');
        setTimeout(() => process.exit(0), 500);
        return;
    }
    if (qrAtual) {
        res.end(`<!DOCTYPE html><html><head><meta charset="utf-8"><script src="https://cloudflare.com"></script></head><body style="background:#111;color:#fff;text-align:center;font-family:sans-serif;padding-top:40px"><h2>📲 Escaneie o QR Code no WhatsApp</h2><div id="qr" style="background:#fff;padding:16px;display:inline-block;border-radius:12px;margin:20px auto"></div><p>A página atualiza sozinha a cada 15s.</p><script>new QRCode(document.getElementById("qr"),{text:${JSON.stringify(qrAtual)},width:280,height:280});setTimeout(()=>location.reload(),15000);</script></body></html>`);
    } else {
        const autoRefresh = statusTexto.includes('✅') ? '' : '<script>setTimeout(()=>location.reload(),4000)</script>';
        res.end(`<body style="background:#111;color:#0f0;text-align:center;font-family:sans-serif;padding-top:60px"><h1>${statusTexto}</h1><p style="margin-top:25px"><a href="/creds.json" style="color:#00d4ff;font-size:18px">📥 Baixar creds.json (Backup)</a></p><p style="margin-top:20px"><a href="/reset" style="color:#ff5555">Forçar novo QR Code</a></p>${autoRefresh}</body>`);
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
    const { state, saveCreds } = await useMultiFileAuthState('./sessao');

    const sock = makeWASocket({
        logger: pino({ level: 'silent' }),
        auth: state,
        browser: Browsers.macOS('Desktop'),
        printQRInTerminal: false,
        syncFullHistory: false,
        connectTimeoutMs: 60000,
        defaultQueryTimeoutMs: 0,
        keepAliveIntervalMs: 25000,
        markOnlineOnConnect: true
    });

    sock.ev.on('creds.update', saveCreds);

    sock.ev.on('connection.update', (update) => {
        const { connection, lastDisconnect, qr } = update;
        if (qr) {
            qrAtual = qr;
            statusTexto = '📲 QR Code aguardando leitura...';
            console.log('📲 Novo QR Code gerado!');
        }
        if (connection === 'close') {
            const code = lastDisconnect?.error?.output?.statusCode;
            statusTexto = `⚠️ Desconectado (${code || 'rede'}). Reconectando...`;
            if (code === DisconnectReason.loggedOut) {
                fs.rmSync('./sessao', { recursive: true, force: true });
            }
            setTimeout(() => iniciar(), 3000);
        } else if (connection === 'open') {
            qrAtual = '';
            statusTexto = '✅ Bot Online e Conectado no WhatsApp!';
            console.log('✅ Bot conectado com sucesso!');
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
