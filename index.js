const http = require('http');
const fs = require('fs');
const QRCode = require('qrcode');
const pino = require('pino');
const { default: makeWASocket, DisconnectReason, useMultiFileAuthState } = require('baileys');
const { responderComando, getCfg } = require('./comandos');
require('./database');

const PORT = process.env.PORT || 3000;
let qrAtual = null;
let codigoPareamento = null;
let numeroAlvo = '';
let statusBot = 'Iniciando sistema...';
let sockAtual = null;

http.createServer(async (req, res) => {
    const u = new URL(req.url, `http://${req.headers.host}`);
    if (u.pathname === '/ping') { res.writeHead(200); return res.end('OK'); }
    const numParam = u.searchParams.get('num');
    if (numParam) {
        numeroAlvo = numParam.replace(/\D/g, '');
        fs.rmSync('./sessao_bot', { recursive: true, force: true });
        codigoPareamento = null;
        qrAtual = null;
        statusBot = `Gerando código para +${numeroAlvo}... Aguarde 6s!`;
        if (sockAtual) { try { sockAtual.end(); } catch {} }
    }
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    if (codigoPareamento) {
        return res.end(`<html><head><meta http-equiv="refresh" content="20"></head><body style="font-family:sans-serif;text-align:center;background:#111;color:#fff;padding:30px"><h2>Digite este código no WhatsApp:</h2><div style="font-size:36px;letter-spacing:6px;background:#222;padding:20px;border-radius:12px;color:#0f0;display:inline-block;margin:15px 0"><b>${codigoPareamento}</b></div><p>WhatsApp > Aparelhos conectados > Conectar aparelho > Conectar com número de telefone</p></body></html>`);
    }
    if (qrAtual) {
        const img = await QRCode.toDataURL(qrAtual);
        return res.end(`<html><head><meta http-equiv="refresh" content="20"></head><body style="font-family:sans-serif;text-align:center;background:#111;color:#fff;padding:30px"><h2>Escaneie o QR Code</h2><img src="${img}" style="width:260px;background:#fff;padding:10px;border-radius:12px"/><p>${statusBot}</p><form method="GET"><input name="num" placeholder="Ou número: 2449..." style="padding:10px;border-radius:8px;border:none"/><button type="submit" style="padding:10px 15px;border-radius:8px;background:#0a0;color:#fff;border:none">Gerar Código 8 Dígitos</button></form></body></html>`);
    }
    return res.end(`<html><head><meta http-equiv="refresh" content="6"></head><body style="font-family:sans-serif;text-align:center;background:#111;color:#0f0;padding:40px"><h2>${statusBot}</h2><form method="GET"><input name="num" placeholder="Número com DDI: 2449..." style="padding:10px;border-radius:8px;border:none"/><button type="submit" style="padding:10px 15px;border-radius:8px;background:#0a0;color:#fff;border:none">Conectar por Número</button></form></body></html>`);
}).listen(PORT, () => console.log(`Servidor HTTP na porta ${PORT}`));

const limparId = (j) => String(j || '').split('@').at(0).split(':').at(0).replace(/\D/g, '');

async function iniciarBot() {
    const { state, saveCreds } = await useMultiFileAuthState('./sessao_bot');

    const sock = makeWASocket({
        auth: state,
        logger: pino({ level: 'silent' }),
        browser: ['Ubuntu', 'Chrome', '22.04.4'],
        syncFullHistory: false,
        markOnlineOnConnect: false
    });
    sockAtual = sock;

    if (numeroAlvo && !state.creds.registered) {
        setTimeout(async () => {
            try {
                const code = await sock.requestPairingCode(numeroAlvo);
                codigoPareamento = code?.match(/.{1,4}/g)?.join('-') || code;
                statusBot = `Código pronto: ${codigoPareamento}`;
            } catch (err) {
                statusBot = `Erro ao gerar código: ${err.message}`;
            }
        }, 3000);
    }

    sock.ev.on('creds.update', saveCreds);

    sock.ev.on('connection.update', async ({ connection, lastDisconnect, qr }) => {
        if (qr && !numeroAlvo) {
            qrAtual = qr;
            statusBot = 'Aguardando leitura do QR Code...';
            console.log('QR Code gerado!');
        }
        if (connection === 'open') {
            qrAtual = null;
            codigoPareamento = null;
            numeroAlvo = '';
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
                statusBot = `Aguardando WhatsApp... (${code || 'reconectando'})`;
                setTimeout(iniciarBot, 8000);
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
