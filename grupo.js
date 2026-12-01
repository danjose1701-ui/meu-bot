const { db, salvarDB } = require('./database');
const limparId = (j) => String(j || '').split('@').at(0).split(':').at(0).replace(/\D/g, '');
const palavroes = ['caralho','krl','cona','puta','puto','fdp','filho da puta','filha da puta','foda','fodas','fodase','foda-se','foder','fuder','arrombado','arrombada','buceta','boceta','xoxota','rola','viado','bicha','paneleiro','vagabunda','vagabundo','desgracado','merda','bosta','cuzao','vsf','tnc','pqp','cabrao','fuck','bitch','shit','asshole','dick','pussy','whore','slut'];
const links = ['http://','https://','www.','://whatsapp.com','wa.me/','t.me/','youtu.be/','youtube.com','instagram.com','tiktok.com','facebook.com','.com','.net','.org','.ao','.br','.xyz','.io'];
const norm = (t) => String(t || '').toLowerCase().normalize('NFD').split('').filter(c => c.charCodeAt(0) < 768 || c.charCodeAt(0) > 879).join('');

function garantirCfg(from) {
    if (!db.grupos) db.grupos = {};
    if (!db.grupos[from]) db.grupos[from] = { antilink: false, antipalavrao: false, anti18: false, antisticker: false, bemvindo: false, despedida: false, trancarcall: false, privacidadeOn: false };
    return db.grupos[from];
}

async function getPart(sock, from, s1, s2) {
    try {
        const m = await sock.groupMetadata(from), ids = [limparId(s1), limparId(s2)].filter(Boolean);
        return m.participants.find(u => [limparId(u.id), limparId(u.lid), limparId(u.phoneNumber)].some(x => x && ids.includes(x))) || null;
    } catch { return null; }
}

async function enviarCartao(sock, from, jid, texto, mentions = []) {
    let foto = null;
    try { foto = await sock.profilePictureUrl(jid, 'image'); } catch {}
    if (foto) return sock.sendMessage(from, { image: { url: foto }, caption: texto, mentions });
    return sock.sendMessage(from, { text: texto, mentions });
}

async function advertirOuRemover(sock, msg, from, sender, alt, part, tipoKey, motivo) {
    try { await sock.sendMessage(from, { delete: { remoteJid: from, fromMe: false, id: msg.key.id, participant: msg.key.participant || sender } }); } catch {}
    const jid = part?.id || alt || sender;
    if (!db.infracoes) db.infracoes = {};
    const key = `${from}_${tipoKey}_${limparId(jid)}`;
    db.infracoes[key] = (db.infracoes[key] || 0) + 1;
    salvarDB();
    if (db.infracoes[key] >= 2) {
        db.infracoes[key] = 0; salvarDB();
        await sock.groupParticipantsUpdate(from, [jid], 'remove').catch(() => {});
        return enviarCartao(sock, from, jid, `🚨 *MEMBRO REMOVIDO!* 🚨\n\n👤 *Usuário:* @${limparId(jid)}\n📌 *Motivo:* ${motivo} (Reincidência — mensagem apagada)`, [jid]);
    }
    return sock.sendMessage(from, { text: `⚠️ *ADVERTÊNCIA (1/2) — ${motivo.toUpperCase()}!*\n\n@${limparId(jid)}, sua mensagem foi apagada. Na próxima vez você será removido(a) do grupo!`, mentions: [jid] });
}

async function verificarModeracao(sock, msg, from, texto, sender, isDono) {
    try {
        if (!from?.endsWith('@g.us') || isDono) return false;
        const cfg = garantirCfg(from);
        if (!cfg.antilink && !cfg.antipalavrao && !cfg.anti18 && !cfg.antisticker) return false;
        const s = sender || msg.key.participant || '', alt = msg.key.participantAlt || '';
        const part = await getPart(sock, from, s, alt);
        if (part && (part.admin === 'admin' || part.admin === 'superadmin')) return false;
        const m = msg.message?.ephemeralMessage?.message || msg.message || {};

        if (cfg.antisticker && (m.stickerMessage || msg.message?.stickerMessage)) {
            try { await sock.sendMessage(from, { delete: { remoteJid: from, fromMe: false, id: msg.key.id, participant: msg.key.participant || s } }); } catch {}
            await sock.sendMessage(from, { text: `🚫 @${limparId(part?.id || s)}, é *proibido mandar sticker* neste grupo!`, mentions: [part?.id || s] });
            return true;
        }
        const txt = norm([texto, m.conversation, m.extendedTextMessage?.text, m.imageMessage?.caption, m.videoMessage?.caption].filter(Boolean).join(' '));
        const pals = txt.split(' ').map(w => w.replace(/[^a-z0-9+-]/g, '')).filter(Boolean);

        if (cfg.antilink && links.some(l => txt.includes(l))) {
            try { await sock.sendMessage(from, { delete: { remoteJid: from, fromMe: false, id: msg.key.id, participant: msg.key.participant || s } }); } catch {}
            const jid = part?.id || alt || s;
            await sock.groupParticipantsUpdate(from, [jid], 'remove').catch(() => {});
            await enviarCartao(sock, from, jid, `🚨 *MEMBRO REMOVIDO!* 🚨\n\n👤 *Usuário:* @${limparId(jid)}\n📌 *Motivo:* Envio de Link não autorizado (mensagem apagada para todos)`, [jid]);
            return true;
        }
        if (cfg.antipalavrao && txt && palavroes.some(p => (p.includes(' ') || p.includes('-')) ? txt.includes(p) : pals.includes(p))) {
            await advertirOuRemover(sock, msg, from, s, alt, part, 'palavrao', 'Uso de palavrões / ofensas');
            return true;
        }
        if (cfg.anti18 && (txt.includes('+18') || txt.includes('porno') || txt.includes('xvideos') || txt.includes('nudes') || txt.includes('sexo') || msg.message?.viewOnceMessage || msg.message?.viewOnceMessageV2)) {
            await advertirOuRemover(sock, msg, from, s, alt, part, 'adulto18', 'Conteúdo adulto (+18) proibido');
            return true;
        }
        return false;
    } catch { return false; }
}

async function executarGrupo(sock, msg, from, cmd, partes, argTexto, sender, isAdmin, isBotAdmin, isDono, mentionedJid, ctx, reply) {
    const cfg = garantirCfg(from);
    const alvo = (Array.isArray(mentionedJid) ? mentionedJid.at(0) : null) || ctx?.participant;

    if (['antilink','antipalavrao','anti+18','anti18','antisticker','bemvindo','despedida','trancarcall','anticall'].includes(cmd)) {
        const st = ((Array.isArray(partes) ? partes.at(0) : '') || argTexto || '').trim().toLowerCase();
        if (!['on','off'].includes(st)) return reply(`Use: *!${cmd} on* ou *!${cmd} off*`);
        const mapa = { antilink:'antilink', antipalavrao:'antipalavrao', 'anti+18':'anti18', anti18:'anti18', antisticker:'antisticker', bemvindo:'bemvindo', despedida:'despedida', trancarcall:'trancarcall', anticall:'trancarcall' };
        cfg[mapa[cmd]] = (st === 'on'); salvarDB();
        return reply(`🛡️ *${cmd.toUpperCase()}:* ${st === 'on' ? '✅ LIGADO' : '❌ DESLIGADO'}`);
    }
    if (cmd === 'ban' || cmd === 'kick') {
        if (!alvo) return reply('Marque alguém! Ex: *!ban @user*');
        const p = await getPart(sock, from, alvo, '');
        const jid = p?.id || alvo;
        await sock.groupParticipantsUpdate(from, [jid], 'remove');
        return enviarCartao(sock, from, jid, `╭━━〔 🚪 *CARTÃO DE EXPULSÃO* 〕━━╮\n┃ 👤 *Membro:* @${limparId(jid)}\n┃ 🛡️ *Admin:* @${limparId(sender)}\n┃ 📌 *Status:* Removido do grupo\n╰━━━━━━━━━━━━━━━━━━━━━━━━━━╯`, [jid, sender]);
    }
    if (cmd === 'add') {
        const num = limparId(argTexto);
        if (num.length < 8) return reply('Ex: *!add 244923456789*');
        const jid = `${num}@s.whatsapp.net`;
        const res = await sock.groupParticipantsUpdate(from, [jid], 'add');
        const st = String(res?.at(0)?.status || '200');
        if (st === '403') {
            const code = await sock.groupInviteCode(from);
            await sock.sendMessage(jid, { text: `📩 *Convite para o grupo:*\nhttps://://whatsapp.com/${code}` }).catch(() => {});
            return reply(`🔒 Privacidade ativa no número. Convite enviado no privado de *+${num}*!`);
        }
        const meta = await sock.groupMetadata(from);
        return enviarCartao(sock, from, jid, `╭━━〔 👋 *CARTÃO DE BEM-VINDO* 〕━━╮\n┃ 👤 *Membro:* @${num}\n┃ 🎖️ *Cargo:* Membro\n┃ 🔢 *Membro Nº:* #${meta.participants.length}\n╰━━━━━━━━━━━━━━━━━━━━━━━━━━╯`, [jid]);
    }
    if (cmd === 'promover') {
        if (!alvo) return reply('Marque alguém!');
        const jid = (await getPart(sock, from, alvo, ''))?.id || alvo;
        await sock.groupParticipantsUpdate(from, [jid], 'promote');
        return enviarCartao(sock, from, jid, `╭━━〔 👑 *PROMOÇÃO DE CARGO* 〕━━╮\n┃ 👤 *Membro:* @${limparId(jid)}\n┃ 🎖️ *Novo Cargo:* Administrador(a)\n┃ 🛡️ *Promovido por:* @${limparId(sender)}\n╰━━━━━━━━━━━━━━━━━━━━━━━━━━╯`, [jid, sender]);
    }
    if (cmd === 'rebaixar') {
        if (!alvo) return reply('Marque alguém!');
        const jid = (await getPart(sock, from, alvo, ''))?.id || alvo;
        await sock.groupParticipantsUpdate(from, [jid], 'demote');
        return enviarCartao(sock, from, jid, `╭━━〔 📉 *REBAIXAMENTO DE CARGO* 〕━━╮\n┃ 👤 *Membro:* @${limparId(jid)}\n┃ 🎖️ *Novo Cargo:* Membro Comum\n┃ 🛡️ *Por:* @${limparId(sender)}\n╰━━━━━━━━━━━━━━━━━━━━━━━━━━╯`, [jid, sender]);
    }
    if (cmd === 'warn' || cmd === 'advertir') {
        if (!alvo) return reply('Marque alguém! Ex: *!warn @user*');
        const jid = (await getPart(sock, from, alvo, ''))?.id || alvo;
        if (!db.warns) db.warns = {};
        const key = `${from}_${limparId(jid)}`;
        db.warns[key] = (db.warns[key] || 0) + 1; salvarDB();
        if (db.warns[key] >= 3) {
            db.warns[key] = 0; salvarDB();
            await sock.groupParticipantsUpdate(from, [jid], 'remove');
            return enviarCartao(sock, from, jid, `╭━━〔 🚨 *3/3 ADVERTÊNCIAS* 〕━━╮\n┃ 👤 *Membro:* @${limparId(jid)}\n┃ 🛡️ *Admin:* @${limparId(sender)}\n┃ 📌 *Ação:* Removido por atingir 3 avisos\n╰━━━━━━━━━━━━━━━━━━━━━━━━━━╯`, [jid, sender]);
        }
        return enviarCartao(sock, from, jid, `╭━━〔 ⚠️ *ADVERTÊNCIA (${db.warns[key]}/3)* 〕━━╮\n┃ 👤 *Membro:* @${limparId(jid)}\n┃ 🛡️ *Admin:* @${limparId(sender)}\n┃ 📌 *Aviso:* Ao atingir 3/3 será removido!\n╰━━━━━━━━━━━━━━━━━━━━━━━━━━╯`, [jid, sender]);
    }
module.exports = { executarGrupo, verificarModeracao, enviarCartao };

