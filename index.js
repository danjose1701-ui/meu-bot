const http = require('http');
const https = require('https');
const fs = require('fs');
const QRCode = require('qrcode');
const pino = require('pino');
const { default: makeWASocket, DisconnectReason, useMultiFileAuthState } = require('baileys');
const { responderComando, getCfg } = require('./comandos');
require('./database');

const PORT = process.env.PORT || 3000;
let qrAtual = null;
let statusBot = 'Iniciando sistema...';

http.createServer(async (req, res) => {
    if (req.url === '/ping') { res.writeHead(200); return res.end('OK'); }
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    if (qrAtual) {
        const img = await QRCode.toDataURL(qrAtual);
        return res.end(`<html><head><meta http-equiv="refresh" content="15"></head><body style="font-family:sans-serif;text-align:center;background:#111;color:#fff;padding:30px"><h2>Escaneie o QR Code no WhatsApp</h2><img src="${img}" style="width:280px;background:#fff;padding:10px;border-radius:12px"/><p>${statusBot}</p></body></html>`);
    }
    return res.end(`<html><head><meta http-equiv="refresh" content="5"></head><body style="font-family:sans-serif;text-align:center;background:#111;color:#0f0;padding:40px"><h2>${statusBot}</h2></body></html>`);
}).listen(PORT, () => console.log(`Servidor HTTP na porta ${PORT}`));

const limparId = (j) => String(j || '').split('@').at(0).split(':').at(0).replace(/\D/g, '');

function obterVersaoWeb() {
    return new Promise((resolve) => {
        const req = https.get('https://whatsapp.com', { headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' } }, (res) => {
            let body = '';
            res.on('data', (c) => body += c);
            res.on('end', () => {
                const m = body.match(/client_revision":\s*(\d+)/);
                if (m && m[1]) return resolve([2, 3000, Number(m[1])]);
                resolve([2, 3000, 1025190524]);
            });
        });
        req.on('error', () => resolve([2, 3000, 1025190524]));
        req.setTimeout(5000, () => { req.destroy(); resolve([2, 3000, 1025190524]); });
    });
}

async function iniciarBot() {
    const { state, saveCreds } = await useMultiFileAuthState('./sessao_bot');
    const version = await obterVersaoWeb();
    console.log('Versão WA Web:', version.join('.'));

    const sock = makeWASocket({
        version,
        auth: state,
        logger: pino({ level: 'silent' }),
        browser: ['Windows', 'Chrome', '131.0.0'],
        syncFullHistory: false,
        markOnlineOnConnect: false
    });

    sock.ev.on('creds.update', saveCreds);

    sock.ev.on('connection.update', async ({ connection, lastDisconnect, qr }) => {
        if (qr) {
            qrAtual = qr;
            statusBot = 'Aguardando leitura do QR Code...';
            console.log('QR Code gerado!');
        }
        if (connection === 'open') {
            qrAtual = null;
            statusBot = '✅ Bot Online e Blindado 24/7!';
            console.log('✅ Bot conectado!');
        }
        if (connection === 'close') {
            const code = lastDisconnect?.error?.output?.statusCode;
            console.log('Fechado:', code);
            if ((code === DisconnectReason.loggedOut || code === 401 || code === 405) && state.creds?.registered) {
                fs.rmSync('./sessao_bot', { recursive: true, force: true });
                statusBot = 'Sessão limpa. Reiniciando...';
                setTimeout(iniciarBot, 3000);
            } else {
                statusBot = `Conectando ao WhatsApp... (${code || 'aguarde'})`;
                setTimeout(iniciarBot, 6000);
            }
        }
    });

    sock.ev.on('call', async (calls) => {
        for (const c of calls) {
            if (c.status === 'offer' && c.chatId?.endsWith('@g.us') && getCfg(c.chatId)?.trancarcall) {
                try {
                    await sock.rejectCall(c.id, c.from);
                    await sock.groupParticipantsUpdate(c.chatId, [c.from], 'remove');
                    await sock.sendMessage(c.chatId, { text: `📵 *ANTI-CALL!* @${limparId(c.from)} removido(a).`, mentions: [c.from] });
                } catch {}
            }
        }
    });

    sock.ev.on('group-participants.update', async ({ id, participants, action }) => {
        try {
            if (!id?.endsWith('@g.us')) return;
            const cfg = getCfg(id);
            if (!cfg.bemvindo) return;
            for (const p of participants) {
                const jid = typeof p === 'string' ? p : (p.id || '');
                if (!jid) continue;
                const tag = `@${limparId(jid)}`;
                let txt = '';
                if (action === 'add') txt = (cfg.textoBemVindo || '👋 Bem-vindo(a) @user!').replace(/@user/gi, tag);
                if (action === 'remove') txt = (cfg.textoDespedida || '🚪 @user saiu.').replace(/@user/gi, tag);
                if (action === 'promote') txt = (cfg.textoPromover || '👑 @user agora é ADM!').replace(/@user/gi, tag);
                if (action === 'demote') txt = (cfg.textoRebaixar || '📉 @user rebaixado.').replace(/@user/gi, tag);
                if (txt) await sock.sendMessage(id, { text: txt, mentions: [jid] });
            }
        } catch {}
    });

    sock.ev.on('messages.upsert', async ({ messages, type }) => {
        if (type !== 'notify') return;
        for (const msg of messages) {
            if (msg.message) responderComando(sock, msg).catch(() => {});
        }
    });
}

iniciarBot();
