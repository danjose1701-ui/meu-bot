const http = require('http');
const fs = require('fs');
const QRCode = require('qrcode');
const pino = require('pino');
const { default: makeWASocket, DisconnectReason, useMultiFileAuthState, fetchLatestWaWebVersion, Browsers } = require('baileys');
const { responderComando, getCfg } = require('./comandos');
require('./database');

const PORT = process.env.PORT || 3000;
let qrAtual = null;
let statusBot = 'Iniciando Bot utilizado...';

http.createServer(async (req, res) => {
    if (req.url === '/ping') { res.writeHead(200); return res.end('OK'); }
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    if (qrAtual) {
        const img = await QRCode.toDataURL(qrAtual);
        return res.end(`<html><head><meta http-equiv="refresh" content="15"></head><body style="font-family:sans-serif;text-align:center;background:#111;color:#fff;padding:30px"><h2>Bot utilizado — Escaneie o QR Code</h2><img src="${img}" style="width:280px;background:#fff;padding:10px;border-radius:12px"/><p>${statusBot}</p></body></html>`);
    }
    return res.end(`<html><head><meta http-equiv="refresh" content="5"></head><body style="font-family:sans-serif;text-align:center;background:#111;color:#0f0;padding:40px"><h2>${statusBot}</h2></body></html>`);
}).listen(PORT, () => console.log(`Servidor HTTP na porta ${PORT}`));

const limparId = (j) => String(j || '').split('@').at(0).split(':').at(0).replace(/\D/g, '');

async function iniciarBot() {
    const { state, saveCreds } = await useMultiFileAuthState('./sessao_bot');
    const { version } = await fetchLatestWaWebVersion();

    const sock = makeWASocket({
        version,
        auth: state,
        logger: pino({ level: 'silent' }),
        browser: Browsers.windows('Chrome'),
        syncFullHistory: false,
        markOnlineOnConnect: false
    });

    sock.ev.on('creds.update', saveCreds);

    sock.ev.on('connection.update', async ({ connection, lastDisconnect, qr }) => {
        if (qr) { qrAtual = qr; statusBot = 'Aguardando leitura do QR Code...'; }
       if (connection === 'open') { qrAtual = null; statusBot = '✅ Bot utilizado Online 24/7! (Nuvem ligada)'; console.log('✅ Bot conectado!'); }
        if (connection === 'close') {
            const code = lastDisconnect?.error?.output?.statusCode;
            if ((code === DisconnectReason.loggedOut || code === 401 || code === 405) && state.creds?.registered) {
                fs.rmSync('./sessao_bot', { recursive: true, force: true });
                statusBot = 'Sessão limpa. Reiniciando...';
                setTimeout(iniciarBot, 3000);
            } else {
                statusBot = `Conectando... (${code || 'aguarde'})`;
                setTimeout(iniciarBot, 5000);
            }
        }
    });

    sock.ev.on('call', async (calls) => {
        for (const c of calls) {
            if (c.status === 'offer' && c.chatId?.endsWith('@g.us') && getCfg(c.chatId)?.trancarcall) {
                try { await sock.rejectCall(c.id, c.from); } catch {}
            }
        }
    });

    sock.ev.on('group-participants.update', async ({ id, participants, action }) => {
        try {
            if (!id?.endsWith('@g.us')) return;
            const cfg = getCfg(id);
            if (action === 'add' && !cfg.bemvindo) return;
            if (action === 'remove' && !cfg.despedida) return;
            if (!['add', 'remove'].includes(action)) return;
            const meta = await sock.groupMetadata(id).catch(() => ({ subject: 'Grupo', participants: [] }));
            for (const p of participants) {
                const jid = typeof p === 'string' ? p : (p.id || '');
                if (!jid) continue;
                const tag = `@${limparId(jid)}`;
                const idx = meta.participants.findIndex(u => limparId(u.id) === limparId(jid));
                const numMembro = idx >= 0 ? idx + 1 : meta.participants.length;
                const cargo = (idx >= 0 && meta.participants[idx]?.admin) ? 'Administrador(a)' : 'Membro';
                const padrao = action === 'add'
                    ? `╭━━〔 👋 *CARTÃO DE BEM-VINDO* 〕━━╮\n┃ 👤 *Membro:* ${tag}\n┃ 🎖️ *Cargo:* ${cargo}\n┃ 🔢 *Membro Nº:* #${numMembro}\n┃ 🏠 *Grupo:* ${meta.subject}\n╰━━━━━━━━━━━━━━━━━━━━━━━━━━╯`
                    : `╭━━〔 🚪 *CARTÃO DE DESPEDIDA* 〕━━╮\n┃ 👤 *Membro:* ${tag}\n┃ 👋 Saiu do grupo *${meta.subject}*.\n╰━━━━━━━━━━━━━━━━━━━━━━━━━━╯`;
                const txt = (action === 'add' ? (cfg.textoBemVindo || padrao) : (cfg.textoDespedida || padrao)).replace(/@user/gi, tag);
                let fotoUrl = null;
                try { fotoUrl = await sock.profilePictureUrl(jid, 'image'); } catch {}
                if (fotoUrl) await sock.sendMessage(id, { image: { url: fotoUrl }, caption: txt, mentions: [jid] });
                else await sock.sendMessage(id, { text: txt, mentions: [jid] });
            }
        } catch {}
    });

    sock.ev.on('messages.upsert', async ({ messages, type }) => {
        if (type !== 'notify' && type !== 'append') return;
        for (const msg of messages) {
            if (msg.message) responderComando(sock, msg).catch(() => {});
        }
    });
}

iniciarBot();
