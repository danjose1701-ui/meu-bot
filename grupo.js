const { db, salvarDB } = require('./database');
const limparId = (j) => String(j || '').split('@').at(0).split(':').at(0).replace(/\D/g, '');
const palavroes = ['caralho','krl','cona','puta','puto','fdp','foda','fodas','fodasse','foder','fuder','arrombado','buceta','xoxota','pissa','pipito','bicha','paneleiro','vagabunda','vagabundo','desgracado','merda','bosta','cuzao','vsf','tnc','pqp','cabrao','fuck','bitch','shit'];
const links = ['http://','https://','www.','://whatsapp.com','wa.me/','t.me/','youtu.be/','youtube.com','instagram.com','tiktok.com','facebook.com','.com','.net','.org','.ao','.br','.xyz','.io'];
const norm = (t) => String(t || '').toLowerCase().normalize('NFD').split('').filter(c => c.charCodeAt(0) < 768 || c.charCodeAt(0) > 879).join('');

function garantirCfg(from) {
    if (!db.grupos) db.grupos = {};
    if (!db.grupos[from]) db.grupos[from] = { antilink: false, antipalavrao: false, anti18: false, antisticker: false, trancarcall: false, privacidadeOn: false };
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
    return foto ? sock.sendMessage(from, { image: { url: foto }, caption: texto, mentions }) : sock.sendMessage(from, { text: texto, mentions });
}

async function advertirOuRemover(sock, msg, from, jid, motivo) {
    try { await sock.sendMessage(from, { delete: { remoteJid: from, fromMe: false, id: msg.key.id, participant: msg.key.participant || jid } }); } catch {}
    if (!db.infracoes) db.infracoes = {};
    const key = `${from}_${motivo}_${limparId(jid)}`;
    db.infracoes[key] = (db.infracoes[key] || 0) + 1; salvarDB();
    if (db.infracoes[key] >= 2) {
        db.infracoes[key] = 0; salvarDB();
        await sock.groupParticipantsUpdate(from, [jid], 'remove').catch(() => {});
        return enviarCartao(sock, from, jid, `🚨 *MEMBRO REMOVIDO!*\n👤 *Usuário:* @${limparId(jid)}\n📌 *Motivo:* ${motivo} (Reincidência)`, [jid]);
    }
    return sock.sendMessage(from, { text: `⚠️ *ADVERTÊNCIA (1/2):* @${limparId(jid)}, mensagem apagada (${motivo}).`, mentions: [jid] });
}

async function verificarModeracao(sock, msg, from, texto, sender, isDono) {
    try {
        if (!from?.endsWith('@g.us') || isDono) return false;
        const cfg = garantirCfg(from), s = msg.key.participant || sender || '', alt = msg.key.participantAlt || '';
        const part = await getPart(sock, from, s, alt);
        if (part && (part.admin === 'admin' || part.admin === 'superadmin')) return false;
        const jid = part?.id || s || alt, id = limparId(jid);
        const del = { remoteJid: from, fromMe: false, id: msg.key.id, participant: msg.key.participant || s };

        if (db.silenciados?.some(x => x.startsWith(`${from}_`) && [id, limparId(s), limparId(alt)].some(i => i && x.endsWith(`_${i}`)))) {
            try { await sock.sendMessage(from, { delete: del }); } catch {}
            return true;
        }
        if (!cfg.antilink && !cfg.antipalavrao && !cfg.anti18 && !cfg.antisticker) return false;
        const m = msg.message?.ephemeralMessage?.message || msg.message || {};

        if (cfg.antisticker && (m.stickerMessage || msg.message?.stickerMessage)) {
            try { await sock.sendMessage(from, { delete: del }); } catch {}
            await sock.sendMessage(from, { text: `🚫 @${id}, é *proibido mandar sticker* neste grupo!`, mentions: [jid] });
            return true;
        }
        const txt = norm([texto, m.conversation, m.extendedTextMessage?.text, m.imageMessage?.caption, m.videoMessage?.caption].filter(Boolean).join(' '));
        const pals = txt.split(/\s+/).map(w => w.replace(/[^a-z0-9+-]/g, '')).filter(Boolean);

        if (cfg.antilink && links.some(l => txt.includes(l))) {
            try { await sock.sendMessage(from, { delete: del }); } catch {}
            await sock.groupParticipantsUpdate(from, [jid], 'remove').catch(() => {});
            await enviarCartao(sock, from, jid, `🚨 *MEMBRO REMOVIDO!*\n👤 *Usuário:* @${id}\n📌 *Motivo:* Link não autorizado`, [jid]);
            return true;
        }
        if (cfg.antipalavrao && txt && palavroes.some(p => pals.includes(p))) { await advertirOuRemover(sock, msg, from, jid, 'Palavrão'); return true; }
        if (cfg.anti18 && (txt.includes('+18') || txt.includes('porno') || txt.includes('xvideos') || txt.includes('nudes') || msg.message?.viewOnceMessage)) { await advertirOuRemover(sock, msg, from, jid, 'Conteúdo +18'); return true; }
        return false;
    } catch { return false; }
}

async function executarGrupo(sock, msg, from, cmd, partes, argTexto, sender, isAdmin, isBotAdmin, isDono, mentionedJid, ctx, reply) {
    const cfg = garantirCfg(from), alvo = (Array.isArray(mentionedJid) ? mentionedJid.at(0) : null) || ctx?.participant;
    if (['antilink','antipalavrao','anti+18','anti18','antisticker','trancarcall','anticall'].includes(cmd)) {
        const st = ((Array.isArray(partes) ? partes.at(0) : '') || argTexto || '').trim().toLowerCase();
        if (!['on','off'].includes(st)) return reply(`Use: *!${cmd} on* ou *!${cmd} off*`);
        const mapa = { antilink:'antilink', antipalavrao:'antipalavrao', 'anti+18':'anti18', anti18:'anti18', antisticker:'antisticker', trancarcall:'trancarcall', anticall:'trancarcall' };
        cfg[mapa[cmd]] = (st === 'on'); salvarDB();
        return reply(`🛡️ *${cmd.toUpperCase()}:* ${st === 'on' ? '✅ LIGADO' : '❌ DESLIGADO'}`);
    }
    if (cmd === 'silenciar') { if (!alvo) return reply('Ex: *!silenciar @user*'); const jid = (await getPart(sock, from, alvo, ''))?.id || alvo; if (!db.silenciados) db.silenciados = []; const k = `${from}_${limparId(jid)}`; if (!db.silenciados.includes(k)) db.silenciados.push(k); salvarDB(); return enviarCartao(sock, from, jid, `🔇 *SILENCIADO:* @${limparId(jid)}`, [jid]); }
    if (cmd === 'dessilenciar') { if (!alvo) return reply('Ex: *!dessilenciar @user*'); const jid = (await getPart(sock, from, alvo, ''))?.id || alvo; db.silenciados = (db.silenciados || []).filter(x => x !== `${from}_${limparId(jid)}`); salvarDB(); return sock.sendMessage(from, { text: `🔊 @${limparId(jid)} *dessilenciado!*`, mentions: [jid] }); }
    if (cmd === 'ban' || cmd === 'kick') { if (!alvo) return reply('Marque alguém!'); const jid = (await getPart(sock, from, alvo, ''))?.id || alvo; await sock.groupParticipantsUpdate(from, [jid], 'remove'); return enviarCartao(sock, from, jid, `🚪 *EXPULSO:* @${limparId(jid)}`, [jid]); }
    if (cmd === 'add') { const num = limparId(argTexto); if (num.length < 8) return reply('Ex: *!add 2449...*'); const jid = `${num}@s.whatsapp.net`; const res = await sock.groupParticipantsUpdate(from, [jid], 'add'); if (String(res?.at(0)?.status) === '403') { await sock.sendMessage(jid, { text: `📩 Convite: https://://whatsapp.com/${await sock.groupInviteCode(from)}` }).catch(() => {}); return reply(`🔒 Convite enviado para *+${num}*!`); } return enviarCartao(sock, from, jid, `👋 *BEM-VINDO:* @${num}`, [jid]); }
    if (cmd === 'promover') { if (!alvo) return reply('Marque alguém!'); const jid = (await getPart(sock, from, alvo, ''))?.id || alvo; await sock.groupParticipantsUpdate(from, [jid], 'promote'); return enviarCartao(sock, from, jid, `👑 *PROMOVIDO:* @${limparId(jid)}`, [jid]); }
    if (cmd === 'rebaixar') { if (!alvo) return reply('Marque alguém!'); const jid = (await getPart(sock, from, alvo, ''))?.id || alvo; await sock.groupParticipantsUpdate(from, [jid], 'demote'); return enviarCartao(sock, from, jid, `📉 *REBAIXADO:* @${limparId(jid)}`, [jid]); }
    if (cmd === 'warn') { if (!alvo) return reply('Marque alguém!'); const jid = (await getPart(sock, from, alvo, ''))?.id || alvo; if (!db.warns) db.warns = {}; const k = `${from}_${limparId(jid)}`; db.warns[k] = (db.warns[k] || 0) + 1; salvarDB(); if (db.warns[k] >= 3) { db.warns[k] = 0; salvarDB(); await sock.groupParticipantsUpdate(from, [jid], 'remove'); return enviarCartao(sock, from, jid, `🚨 *3/3 WARNS — REMOVIDO:* @${limparId(jid)}`, [jid]); } return enviarCartao(sock, from, jid, `⚠️ *WARN (${db.warns[k]}/3):* @${limparId(jid)}`, [jid]); }
    if (cmd === 'mutar') { const m = Math.max(1, parseInt(argTexto, 10) || 5); await sock.groupSettingUpdate(from, 'announcement'); await reply(`🔇 *Fechado por ${m} min!*`); setTimeout(() => { sock.groupSettingUpdate(from, 'not_announcement').catch(() => {}); }, m * 60000); return true; }
    if (cmd === 'abrir') { await sock.groupSettingUpdate(from, 'not_announcement'); return reply('🔓 *Grupo aberto!*'); }
    if (cmd === 'fechar') { await sock.groupSettingUpdate(from, 'announcement'); return reply('🔒 *Grupo fechado!*'); }
    if (cmd === 'apagar') { if (!ctx?.stanzaId) return reply('Responda com *!apagar*'); await sock.sendMessage(from, { delete: { remoteJid: from, fromMe: false, id: ctx.stanzaId, participant: ctx.participant } }); return true; }
    if (cmd === 'todos') { const m = await sock.groupMetadata(from), ids = m.participants.map(u => u.id); return sock.sendMessage(from, { text: `📢 *CHAMADA:*\n\n${ids.map(j => `➣ @${limparId(j)}`).join('\n')}`, mentions: ids }); }
    if (cmd === 'marcar') { if (!argTexto) return reply('Ex: *!marcar Aviso!*'); const m = await sock.groupMetadata(from), ids = m.participants.map(u => u.id); return sock.sendMessage(from, { text: argTexto, mentions: ids }); }
    if (['limpachat','limpargrupo','limparchat','limpatela'].includes(cmd)) return sock.sendMessage(from, { text: '.\n'.repeat(65) + '🧹 *Tela limpa!*' });
    if (cmd === 'linkgp') return reply(`🔗 https://://whatsapp.com/${await sock.groupInviteCode(from)}`);
