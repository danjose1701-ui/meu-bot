const http = require('http');
const QRCode = require('qrcode');
const pino = require('pino');
const { default: makeWASocket, DisconnectReason, fetchLatestBaileysVersion } = require('@whiskeysockets/baileys');
const { useRedisAuthState, limparSessaoRedis } = require('./redisAuth');
const { responderComando, getCfg } = require('./comandos');
const { carregarDB } = require('./database');

const PORT = process.env.PORT || 3000;
let qrAtual = null;
let statusBot = 'Iniciando sistema...';

http.createServer(async (req, res) => {
    if (req.url === '/ping') {
        res.writeHead(200, { 'Content-Type': 'text/plain' });
        return res.end('OK');
    }
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    if (qrAtual) {
        const qrImg = await QRCode.toDataURL(qrAtual);
        return res.end(`<html><head><meta http-equiv="refresh" content="15"><title>Conectar Bot</title></head><body style="font-family:sans-serif;text-align:center;background:#111;color:#fff;padding:30px"><h2>Escaneie o QR Code no WhatsApp</h2><img src="${qrImg}" style="width:280px;border-radius:12px;background:#fff;padding:10px"/><p>${statusBot}</p></body></html>`);
    }
    return res.end(`<html><head><meta http-equiv="refresh" content="10"><title>Status Bot</title></head><body style="font-family:sans-serif;text-align:center;background:#111;color:#0f0;padding:40px"><h2>${statusBot}</h2></body></html>`);
}).listen(PORT, () => console.log(`Servidor HTTP na porta ${PORT}`));

const limparId = (j) => String(j || '').split('@').at(0).split(':').at(0).replace(/\D/g, '');

async function iniciarBot() {
    await carregarDB();
    const { state, saveCreds } = await useRedisAuthState();
    const { version } = await fetchLatestBaileysVersion().catch(() => ({ version: }));

    const sock = makeWASocket({
        version,
        auth: state,
        logger: pino({ level: 'silent' }),
        browser: ['Ubuntu', 'Chrome', '20.0.04'],
        syncFullHistory: false,
        markOnlineOnConnect: false
    });

    sock.ev.on('creds.update', saveCreds);

    sock.ev.on('connection.update', async (update) => {
        const { connection, lastDisconnect, qr } = update;
        if (qr) {
            qrAtual = qr;
            statusBot = 'Aguardando leitura do QR Code...';
            console.log('Novo QR Code gerado!');
        }
        if (connection === 'open') {
            qrAtual = null;
            statusBot = '✅ Bot Online e Blindado 24/7!';
            console.log('✅ Bot conectado com sucesso!');
        }
        if (connection === 'close') {
            const code = lastDisconnect?.error?.output?.statusCode;
            console.log('Conexão fechada, código:', code);
            if (code === DisconnectReason.loggedOut || code === 401 || code === 405) {
                statusBot = 'Sessão expirada. Gerando novo QR Code...';
                await limparSessaoRedis().catch(() => {});
                setTimeout(iniciarBot, 2000);
            } else {
                statusBot = `Reconectando... (${code || 'rede'})`;
                setTimeout(iniciarBot, 4000);
            }
        }
    });

    sock.ev.on('call', async (calls) => {
        for (const c of calls) {
            if (c.status === 'offer' && c.chatId && c.chatId.endsWith('@g.us')) {
                const cfg = getCfg(c.chatId);
                if (cfg && cfg.trancarcall) {
                    try {
                        await sock.rejectCall(c.id, c.from);
                        await sock.groupParticipantsUpdate(c.chatId, [c.from], 'remove');
                        await sock.sendMessage(c.chatId, { text: `📵 *ANTI-CALL ATIVADO!* @${limparId(c.from)} iniciou chamada e foi removido(a).`, mentions: [c.from] });
                    } catch {}
                }
            }
        }
    });

    sock.ev.on('group-participants.update', async (ev) => {
        try {
            const { id, participants, action } = ev;
            if (!id || !id.endsWith('@g.us')) return;
            const cfg = getCfg(id);
            if (!cfg.bemvindo) return;
            for (const p of participants) {
                const jid = typeof p === 'string' ? p : (p.id || '');
                if (!jid) continue;
                const tag = `@${limparId(jid)}`;
                let msgTxt = '';
                if (action === 'add') msgTxt = (cfg.textoBemVindo || '👋 Bem-vindo(a) @user ao grupo!').replace(/@user/gi, tag);
                if (action === 'remove') msgTxt = (cfg.textoDespedida || '🚪 @user saiu do grupo.').replace(/@user/gi, tag);
                if (action === 'promote') msgTxt = (cfg.textoPromover || '👑 @user agora é Administrador!').replace(/@user/gi, tag);
                if (action === 'demote') msgTxt = (cfg.textoRebaixar || '📉 @user deixou de ser Administrador.').replace(/@user/gi, tag);
                if (msgTxt) await sock.sendMessage(id, { text: msgTxt, mentions: [jid] });
            }
        } catch {}
    });

    sock.ev.on('messages.upsert', async ({ messages, type }) => {
        if (type !== 'notify') return;
        for (const msg of messages) {
            if (!msg.message) continue;
            responderComando(sock, msg).catch(() => {});
        }
    });
}

iniciarBot();
