require("http").createServer((req, res) => res.end("Bot Online!")).listen(process.env.PORT || 3000);
const { default: makeWASocket, useMultiFileAuthState, DisconnectReason, fetchLatestBaileysVersion } = require('@whiskeysockets/baileys');
const pino = require('pino');
const qrcode = require('qrcode-terminal');
const { responderComando, getCfg } = require('./comandos');
const { gerarImagemMenu } = require('./config');
const { quizEnquetes } = require('./extras');
const { db, salvarDB } = require('./database');

async function obterFotoUser(sock, jid) {
    try {
        const url = await sock.profilePictureUrl(jid, 'image');
        if (url) return { url };
    } catch {}
    return await gerarImagemMenu();
}

async function iniciar() {
    const { state, saveCreds } = await useMultiFileAuthState('./sessao');
    const { version } = await fetchLatestBaileysVersion();

    const sock = makeWASocket({
        version,
        logger: pino({ level: 'silent' }),
        auth: state,
        printQRInTerminal: false,
        syncFullHistory: false,
        markOnlineOnConnect: true
    });

    sock.ev.on('creds.update', saveCreds);

    sock.ev.on('connection.update', (update) => {
        const { connection, lastDisconnect, qr } = update;
        if (qr) {
            console.log('\n📲 Escaneie o QR Code no WhatsApp:\n');
            qrcode.generate(qr, { small: true });
        }
        if (connection === 'close') {
            const code = lastDisconnect?.error?.output?.statusCode;
            if (code !== DisconnectReason.loggedOut) iniciar();
        } else if (connection === 'open') {
            console.log('✅ Bot do Utilizador online e pronto!');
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
                        await sock.sendMessage(qz.from, { text: `🎯 *QUIZ RESPONDIDO!*\n👤 @${voter.split('@').at(0)} clicou e ganhou *+10 pontos*!\n✅ *Resposta certa:* ${qz.opcaoCerta}`, mentions: [voter] });
                    }
                }
            }
        }
    });

    sock.ev.on('messages.upsert', async (upsert) => {
        for (const msg of (upsert.messages || [])) {
            if (!msg || !msg.message) continue;
            console.log('MSG:', msg.key.remoteJid);
            await responderComando(sock, msg);
        }
    });
}

iniciar();

