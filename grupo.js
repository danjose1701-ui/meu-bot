const { db, salvarDB } = require('./database');
const limparId = (j) => String(j || '').split('@').at(0).split(':').at(0).replace(/\D/g, '');
const palavroes = ['caralho', 'krl', 'cona', 'puta', 'puto', 'fdp', 'foda', 'fodase', 'foder', 'fuder', 'arrombado', 'buceta', 'xoxota', 'rola', 'viado', 'bicha', 'paneleiro', 'vagabunda', 'vagabundo', 'desgracado', 'merda', 'bosta', 'cuzao', 'vsf', 'tnc', 'pqp', 'cabrao', 'fuck', 'bitch', 'shit'];

const links = ['http://','https://','www.','://whatsapp.com','wa.me/','t.me/','youtu.be/','youtube.com','instagram.com','tiktok.com','.com','.net','.org','.ao','.br'];
const norm = (t) => String(t || '').toLowerCase().normalize('NFD').split('').filter(c => c.charCodeAt(0) < 768 || c.charCodeAt(0) > 879).join('');

function garantirCfg(from) {
    if (!db.grupos) db.grupos = {};
    if (!db.grupos[from]) db.grupos[from] = { antilink: false, antipalavrao: false, anti18: false, antisticker: false, bemvindo: false, trancarcall: false, privacidadeOn: false };
    return db.grupos[from];
}

async function getPart(sock, from, s1, s2) {
    try {
        const m = await sock.groupMetadata(from), ids = [limparId(s1), limparId(s2)].filter(Boolean);
        return m.participants.find(u => [limparId(u.id), limparId(u.lid), limparId(u.phoneNumber)].some(x => x && ids.includes(x))) || null;
    } catch { return null; }
}

async function punir(sock, msg, from, sender, alt, part, motivo) {
    try { await sock.sendMessage(from, { delete: { remoteJid: from, fromMe: false, id: msg.key.id, participant: msg.key.participant || sender } }); } catch {}
    const jid = part?.id || alt || sender;
    try {
        await sock.groupParticipantsUpdate(from, [jid], 'remove');
        await sock.sendMessage(from, { text: `🚨 *${motivo}!* Mensagem apagada e @${limparId(jid)} removido(a).`, mentions: [jid] });
    } catch {
        await sock.sendMessage(from, { text: `⚠️ *${motivo}:* Mensagem de @${limparId(jid)} apagada!`, mentions: [jid] });
    }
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
        if (cfg.antisticker && (m.stickerMessage || msg.message?.stickerMessage)) { await sock.sendMessage(from, { delete: { remoteJid: from, fromMe: false, id: msg.key.id, participant: msg.key.participant || s } }); return true; }
        const txt = norm([texto, m.conversation, m.extendedTextMessage?.text, m.imageMessage?.caption, m.videoMessage?.caption].filter(Boolean).join(' '));
        const pals = txt.split(' ').map(w => w.replace(/[^a-z0-9+-]/g, '')).filter(Boolean);
        if (cfg.antilink && links.some(l => txt.includes(l))) { await punir(sock, msg, from, s, alt, part, 'ANTI-LINK'); return true; }
        if (cfg.antipalavrao && txt && palavroes.some(p => (p.includes(' ') || p.includes('-')) ? txt.includes(p) : pals.includes(p))) { await punir(sock, msg, from, s, alt, part, 'ANTI-PALAVRÃO'); return true; }
        if (cfg.anti18 && (txt.includes('+18') || txt.includes('porno') || txt.includes('xvideos') || msg.message?.viewOnceMessage)) { await punir(sock, msg, from, s, alt, part, 'ANTI+18'); return true; }
        return false;
    } catch { return false; }
}

async function executarGrupo(sock, msg, from, cmd, partes, argTexto, sender, isAdmin, isBotAdmin, isDono, mentionedJid, ctx, reply) {
    const cfg = garantirCfg(from);
    const alvo = (Array.isArray(mentionedJid) ? mentionedJid.at(0) : null) || ctx?.participant;
    if (['antilink','antipalavrao','anti+18','anti18','antisticker','bemvindo','trancarcall','anticall'].includes(cmd)) {
        const st = ((Array.isArray(partes) ? partes.at(0) : '') || argTexto || '').trim().toLowerCase();
        if (!['on','off'].includes(st)) return reply(`Use: *!${cmd} on* ou *!${cmd} off*`);
        const mapa = { antilink:'antilink', antipalavrao:'antipalavrao', 'anti+18':'anti18', anti18:'anti18', antisticker:'antisticker', bemvindo:'bemvindo', trancarcall:'trancarcall', anticall:'trancarcall' };
        cfg[mapa[cmd]] = (st === 'on'); salvarDB();
        return reply(`🛡️ *${cmd.toUpperCase()}:* ${st === 'on' ? '✅ ATIVADO' : '❌ DESATIVADO'}`);
    }
    if (['limpargrupo','limparchat','limpatela','limpar'].includes(cmd)) return sock.sendMessage(from, { text: '.\n'.repeat(65) + '🧹 *Chat limpo com sucesso!*' });
    if (cmd === 'mutar') { const m = Math.max(1, parseInt(argTexto, 10) || 5); await sock.groupSettingUpdate(from, 'announcement'); await reply(`🔇 *Mutado por ${m} min!*`); setTimeout(() => sock.groupSettingUpdate(from, 'not_announcement').catch(() => {}), m * 60000); return true; }
    if (cmd === 'bc') { if (!argTexto) return reply('Ex: *!bc Aviso*'); const m = await sock.groupMetadata(from), ids = m.participants.map(u => u.id); return sock.sendMessage(from, { text: `📢 *COMUNICADO*\n\n${argTexto}`, mentions: ids }, { quoted: msg }); }
    if (cmd === 'ban') { if (!alvo) return reply('Marque alguém!'); const j = (await getPart(sock, from, alvo, ''))?.id || alvo; await sock.groupParticipantsUpdate(from, [j], 'remove'); return sock.sendMessage(from, { text: `🔨 @${limparId(j)} removido!`, mentions: [j] }); }
    if (cmd === 'add') { const n = limparId(argTexto); if (!n) return reply('Ex: *!add 244923456789*'); await sock.groupParticipantsUpdate(from, [`${n}@s.whatsapp.net`], 'add'); return reply(`✅ Convite enviado!`); }
    if (cmd === 'promover') { if (!alvo) return reply('Marque alguém!'); const j = (await getPart(sock, from, alvo, ''))?.id || alvo; await sock.groupParticipantsUpdate(from, [j], 'promote'); return sock.sendMessage(from, { text: `👑 @${limparId(j)} agora é ADM!`, mentions: [j] }); }
    if (cmd === 'rebaixar') { if (!alvo) return reply('Marque alguém!'); const j = (await getPart(sock, from, alvo, ''))?.id || alvo; await sock.groupParticipantsUpdate(from, [j], 'demote'); return sock.sendMessage(from, { text: `📉 @${limparId(j)} rebaixado.`, mentions: [j] }); }
    if (cmd === 'apagar') { if (!ctx?.stanzaId) return reply('Responda com *!apagar*'); await sock.sendMessage(from, { delete: { remoteJid: from, fromMe: false, id: ctx.stanzaId, participant: ctx.participant } }); return true; }
    if (cmd === 'abrir') { await sock.groupSettingUpdate(from, 'not_announcement'); return reply('🔓 *Grupo aberto!*'); }
    if (cmd === 'fechar') { await sock.groupSettingUpdate(from, 'announcement'); return reply('🔒 *Grupo fechado!*'); }
    if (cmd === 'todos') { const m = await sock.groupMetadata(from), ids = m.participants.map(u => u.id); return sock.sendMessage(from, { text: `📢 *TODOS:* ${argTexto || ''}\n\n${ids.map(j => `➣ @${limparId(j)}`).join('\n')}`, mentions: ids }, { quoted: msg }); }
    if (cmd === 'marcar') { const m = await sock.groupMetadata(from), ids = m.participants.filter(u => !u.admin).map(u => u.id); return sock.sendMessage(from, { text: `📣 *AVISO:* ${argTexto || ''}\n\n${ids.map(j => `➣ @${limparId(j)}`).join('\n')}`, mentions: ids }, { quoted: msg }); }
    if (cmd === 'linkgp') return reply(`🔗 https://://whatsapp.com/${await sock.groupInviteCode(from)}`);
    if (cmd === 'resetlink') { await sock.groupRevokeInvite(from); return reply('🔄 *Link redefinido!*'); }
    if (cmd === 'regras') { const m = await sock.groupMetadata(from); return reply(`📜 *REGRAS:*\n\n${m.desc || 'Sem regras.'}`); }
    if (cmd === 'infogrupo') { const m = await sock.groupMetadata(from); return reply(`ℹ️ *INFO:* ${m.subject}\nAnti-Link: ${cfg.antilink ? 'ON' : 'OFF'} | Anti-Palavrão: ${cfg.antipalavrao ? 'ON' : 'OFF'} | Anti-Sticker: ${cfg.antisticker ? 'ON' : 'OFF'}`); }
    return null;
}

module.exports = { executarGrupo, verificarModeracao };
