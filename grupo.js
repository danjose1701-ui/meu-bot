const { db, salvarDB } = require('./database');
const floodMap = new Map();
const limparId = (j) => String(j || '').split('@').at(0).split(':').at(0).split('').filter(c => c >= '0' && c <= '9').join('');

const listaPalavroes = ['caralho','krl','cona','puta','puto','fdp','filho da puta','filha da puta','foda','fodas','fodase','foda-se','foder','fuder','arrombado','arrombada','buceta','boceta','xoxota','rola','viado','bicha','paneleiro','vagabunda','vagabundo','desgracado','merda','bosta','cuzao','vsf','tnc','pqp','cabrao','fuck','fucking','fucker','motherfucker','bitch','shit','bullshit','asshole','dick','cock','pussy','cunt','whore','slut','bastard','wanker','stfu'];
const listaAdulto18 = ['pornhub','xvideos','xnxx','onlyfans','redtube','youporn','xhamster','hentai','pornografia','porno','porn','nudes','nude','sexo','sex','xxx','+18','nsfw','putaria','boquete','blowjob','punheta','siririca','masturbacao','orgia','strip','erotico','transar','trepar','pelada','pelado','tesao'];
const padroesLink = ['http://','https://','www.','://whatsapp.com','wa.me/','t.me/','youtu.be/','youtube.com','instagram.com','tiktok.com','facebook.com','.com','.net','.org','.ao','.br','.xyz','.io'];

const norm = (t) => String(t || '').toLowerCase().normalize('NFD').split('').filter(c => c.charCodeAt(0) < 768 || c.charCodeAt(0) > 879).join('');

function garantirCfg(from) {
    if (!db.grupos) db.grupos = {};
    if (!db.grupos[from]) db.grupos[from] = { antilink: false, antipalavrao: false, anti18: false, antiflood: false, antisticker: false, bemvindo: false, trancarcall: false, privacidadeOn: false, textoBemVindo: '👋 Bem-vindo(a) @user ao grupo!', textoDespedida: '🚪 @user saiu do grupo.', textoPromover: '👑 @user agora é Administrador!', textoRebaixar: '📉 @user deixou de ser Administrador.' };
    return db.grupos[from];
}

async function obterParticipanteReal(sock, from, sender, senderAlt) {
    try {
        const meta = await sock.groupMetadata(from);
        const ids = [limparId(sender), limparId(senderAlt)].filter(Boolean);
        return meta.participants.find(u => [limparId(u.id), limparId(u.lid), limparId(u.phoneNumber)].some(x => x && ids.includes(x))) || null;
    } catch { return null; }
}

async function apagarMensagem(sock, msg, from, sender) {
    try { await sock.sendMessage(from, { delete: { remoteJid: from, fromMe: false, id: msg.key.id, participant: msg.key.participant || sender } }); }
    catch { try { await sock.sendMessage(from, { delete: msg.key }); } catch {} }
}

async function punirInfrator(sock, msg, from, sender, senderAlt, partReal, motivo) {
    await apagarMensagem(sock, msg, from, sender);
    const candidatos = [...new Set([partReal?.id, partReal?.phoneNumber ? limparId(partReal.phoneNumber) + '@s.whatsapp.net' : null, senderAlt && String(senderAlt).includes('@') ? senderAlt : null, sender].filter(Boolean))];
    const jidMencao = candidatos.at(0) || sender;
    let removeu = false;
    for (const alvoJid of candidatos) {
        try {
            const res = await sock.groupParticipantsUpdate(from, [alvoJid], 'remove');
            if (Array.isArray(res) && res.at(0)?.status && String(res.at(0).status) !== '200') continue;
            removeu = true; break;
        } catch {}
    }
    if (removeu) await sock.sendMessage(from, { text: `🚨 *${motivo} ATIVADO!*\n🗑️ Mensagem apagada e @${limparId(jidMencao)} foi *removido(a)* do grupo.`, mentions: [jidMencao] });
    else await sock.sendMessage(from, { text: `⚠️ *${motivo}:* Mensagem de @${limparId(jidMencao)} apagada!`, mentions: [jidMencao] });
}

async function verificarModeracao(sock, msg, from, texto, sender, isDono) {
    try {
        if (!from || !from.endsWith('@g.us') || isDono) return false;
        const cfg = garantirCfg(from);
        if (!cfg.antilink && !cfg.antipalavrao && !cfg.anti18 && !cfg.antisticker && !cfg.antiflood) return false;
        const realSender = sender || msg.key.participant || '', senderAlt = msg.key.participantAlt || '';
        const partReal = await obterParticipanteReal(sock, from, realSender, senderAlt);
        if (partReal && (partReal.admin === 'admin' || partReal.admin === 'superadmin')) return false;
        let m = msg.message || {};
        if (m.ephemeralMessage?.message) m = m.ephemeralMessage.message;
        if (cfg.antisticker && (m.stickerMessage || msg.message?.stickerMessage)) { await apagarMensagem(sock, msg, from, realSender); return true; }
        const textoCompleto = [texto, m.conversation, m.extendedTextMessage?.text, m.imageMessage?.caption, m.videoMessage?.caption, m.documentMessage?.caption, m.extendedTextMessage?.matchedText, m.extendedTextMessage?.canonicalUrl].filter(Boolean).join(' ');
        const limpo = norm(textoCompleto);
        const palavras = limpo.split(' ').map(w => w.split('').filter(ch => (ch >= 'a' && ch <= 'z') || (ch >= '0' && ch <= '9') || ch === '+' || ch === '-').join('')).filter(Boolean);
        if (cfg.antilink && padroesLink.some(lk => limpo.includes(lk))) { await punirInfrator(sock, msg, from, realSender, senderAlt, partReal, 'ANTI-LINK'); return true; }
        if (cfg.antipalavrao && textoCompleto && listaPalavroes.some(p => (p.includes(' ') || p.includes('-')) ? limpo.includes(p) : (palavras.includes(p) || palavras.some(w => w.startsWith(p) && w.length <= p.length + 2)))) { await punirInfrator(sock, msg, from, realSender, senderAlt, partReal, 'ANTI-PALAVRÃO'); return true; }
        if (cfg.anti18 && (listaAdulto18.some(p => (p.includes(' ') || p.includes('+')) ? limpo.includes(p) : palavras.includes(p)) || msg.message?.viewOnceMessage || msg.message?.viewOnceMessageV2)) { await punirInfrator(sock, msg, from, realSender, senderAlt, partReal, 'ANTI+18'); return true; }
        if (cfg.antiflood) {
            const chave = `${from}_${limparId(realSender)}`, agora = Date.now();
            const reg = (floodMap.get(chave) || []).filter(t => agora - t < 5000);
            reg.push(agora); floodMap.set(chave, reg);
            if (reg.length >= 5) { floodMap.delete(chave); await punirInfrator(sock, msg, from, realSender, senderAlt, partReal, 'ANTI-FLOOD'); return true; }
        }
        return false;
    } catch { return false; }
}

async function executarGrupo(sock, msg, from, cmd, partes, argTexto, sender, isAdmin, isBotAdmin, isDono, mentionedJid, ctx, reply) {
    const cfg = garantirCfg(from);
    const alvo = (Array.isArray(mentionedJid) ? mentionedJid.at(0) : null) || ctx?.participant;
    if (['antilink','antipalavrao','anti+18','anti18','antiflood','antisticker','bemvindo','trancarcall','anticall'].includes(cmd)) {
        const st = ((Array.isArray(partes) ? partes.at(0) : '') || argTexto || '').trim().toLowerCase();
        if (!['on','off'].includes(st)) return reply(`Use: *!${cmd} on* ou *!${cmd} off*`);
        const mapa = { antilink:'antilink', antipalavrao:'antipalavrao', 'anti+18':'anti18', anti18:'anti18', antiflood:'antiflood', antisticker:'antisticker', bemvindo:'bemvindo', trancarcall:'trancarcall', anticall:'trancarcall' };
        cfg[mapa[cmd]] = (st === 'on'); db.grupos[from] = cfg; salvarDB();
        return reply(`🛡️ *${cmd.toUpperCase()}:* ${st === 'on' ? '✅ ATIVADO' : '❌ DESATIVADO'}`);
    }
    if (cmd === 'limparchat' || cmd === 'limpatela') return sock.sendMessage(from, { text: '.\n'.repeat(65) + '🧹 *Tela do chat limpa com sucesso!*' });
    if (cmd === 'mutar' || cmd === 'mute') {
        const mins = Math.max(1, parseInt(Array.isArray(partes) ? partes.at(0) : argTexto, 10) || 5);
        await sock.groupSettingUpdate(from, 'announcement');
        await reply(`🔇 *GRUPO MUTADO POR ${mins} MINUTO(S)!*`);
        setTimeout(async () => { try { await sock.groupSettingUpdate(from, 'not_announcement'); await sock.sendMessage(from, { text: '🔊 *GRUPO REABERTO!*' }); } catch {} }, mins * 60000);
        return true;
    }
    if (cmd === 'bc') { if (!argTexto) return reply('Ex: *!bc Comunicado oficial!*'); const m = await sock.groupMetadata(from), ids = m.participants.map(u => u.id); return sock.sendMessage(from, { text: `📢 *COMUNICADO OFICIAL*\n\n${argTexto}`, mentions: ids }, { quoted: msg }); }
    if (cmd === 'warn' || cmd === 'advertir') { if (!alvo) return reply('Ex: *!warn @user*'); const jid = (await obterParticipanteReal(sock, from, alvo, ''))?.id || alvo; if (!db.warns) db.warns = {}; const key = `${from}_${limparId(jid)}`; db.warns[key] = (db.warns[key] || 0) + 1; salvarDB(); if (db.warns[key] >= 3) { db.warns[key] = 0; salvarDB(); await sock.groupParticipantsUpdate(from, [jid], 'remove'); return sock.sendMessage(from, { text: `🚨 *3/3 ADVERTÊNCIAS!* @${limparId(jid)} removido(a)!`, mentions: [jid] }); } return sock.sendMessage(from, { text: `⚠️ *ADVERTÊNCIA (${db.warns[key]}/3)* em @${limparId(jid)}!`, mentions: [jid] }, { quoted: msg }); }
    if (cmd === 'ban' || cmd === 'kick') { if (!alvo) return reply('Marque alguém!'); const jid = (await obterParticipanteReal(sock, from, alvo, ''))?.id || alvo; await sock.groupParticipantsUpdate(from, [jid], 'remove'); return sock.sendMessage(from, { text: `🔨 @${limparId(jid)} removido(a)!`, mentions: [jid] }); }
    if (cmd === 'add') { const num = limparId(argTexto); if (!num) return reply('Ex: *!add 244923456789*'); await sock.groupParticipantsUpdate(from, [`${num}@s.whatsapp.net`], 'add'); return reply(`✅ Convite enviado para *+${num}*.`); }
    if (cmd === 'promover') { if (!alvo) return reply('Marque alguém!'); const jid = (await obterParticipanteReal(sock, from, alvo, ''))?.id || alvo; await sock.groupParticipantsUpdate(from, [jid], 'promote'); return sock.sendMessage(from, { text: `👑 @${limparId(jid)} agora é ADM!`, mentions: [jid] }); }
    if (cmd === 'rebaixar') { if (!alvo) return reply('Marque alguém!'); const jid = (await obterParticipanteReal(sock, from, alvo, ''))?.id || alvo; await sock.groupParticipantsUpdate(from, [jid], 'demote'); return sock.sendMessage(from, { text: `📉 @${limparId(jid)} rebaixado.`, mentions: [jid] }); }
