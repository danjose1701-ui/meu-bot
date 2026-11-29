const { configBot, gerarImagemMenu } = require('./config');
const { db, salvarDB } = require('./database');
const avisos = new Map();

const getCfg = (id) => {
    if (!db.grupos[id]) {
        db.grupos[id] = {
            antilink: false, bemvindo: true, antipalavrao: false, anti18: false,
            antiflood: false, antisticker: false, trancarcall: false,
            textoBemVindo: '👋 *BEM-VINDO(A)!*\nOlá @user, seja muito bem-vindo(a) ao grupo!',
            textoDespedida: '🚪 *DESPEDIDA!*\n@user saiu ou foi removido do grupo. Até breve!',
            textoPromover: '👑 *NOVO ADMINISTRADOR!*\nParabéns @user, agora você é um administrador!',
            textoRebaixar: '📉 *REBAIXADO!*\n@user deixou de ser administrador.'
        };
        salvarDB();
    }
    return db.grupos[id];
};

const limparId = (jid) => (jid || '').split('@').at(0).split(':').at(0).replace(/\D/g, '');

async function pegarCodigoGrupo(sock, groupJid) {
    let code = await sock.groupInviteCode(groupJid);
    if (!code) {
        const res = await sock.query({ tag: 'iq', attrs: { type: 'get', xmlns: 'w:g2', to: groupJid }, content: [{ tag: 'invite', attrs: {} }] });
        code = res?.content?.find(c => c.tag === 'invite')?.attrs?.code;
    }
    return code;
}

async function enviarComFoto(sock, from, userJid, texto) {
    let img;
    try {
        const url = await sock.profilePictureUrl(userJid, 'image');
        if (url) img = { url };
    } catch {}
    if (!img) img = await gerarImagemMenu();
    const num = userJid.split('@').at(0);
    return sock.sendMessage(from, { image: img, caption: texto.replace(/@user/gi, '@' + num), mentions: [userJid] });
}

async function executarGrupo(sock, msg, from, cmd, partes, argTexto, sender, senderId, isDonoOuHost, botNum, botLid, ctx, mentionedJid, reply) {
    const p = configBot.prefixo;
    const cmdsGrupo = ['admins', 'infogrupo', 'regras', 'linkgp', 'resetlink', 'abrir', 'fechar', 'trancarcall', 'mutar', 'sorteio', 'marcar', 'tagall', 'todos', 'bc', 'ban', 'add', 'promover', 'rebaixar', 'apagar', 'warn', 'antilink', 'bemvindo', 'antipalavrao', 'anti+18', 'anti18', 'antiflood', 'antisticker', 'setbemvindo', 'setdespedida', 'setpromover', 'setrebaixar', 'enquete', 'rankativos', 'inativos', 'limparchat'];
    if (!cmdsGrupo.includes(cmd)) return null;
    if (!from.endsWith('@g.us')) return reply('❌ Este comando só pode ser usado em grupos!');

    try {
        const meta = await sock.groupMetadata(from);
        const admins = meta.participants.filter(x => Boolean(x.admin));
        const senderAlt = limparId(msg.key.participantAlt || msg.key.remoteJidAlt);
        const isAdmin = isDonoOuHost || admins.some(x => [limparId(x.id), limparId(x.lid), limparId(x.phoneNumber)].some(id => id && (id === senderId || id === senderAlt)));

        let rawTarget = mentionedJid.at(0) || ctx?.participant || (partes.at(0) ? partes.at(0).replace(/\D/g, '') : null);
        let target = null;
        if (rawTarget) {
            const tc = limparId(rawTarget);
            const enc = meta.participants.find(u => [limparId(u.id), limparId(u.lid), limparId(u.phoneNumber)].includes(tc));
            target = enc ? enc.id : (rawTarget.includes('@') ? rawTarget : tc + '@s.whatsapp.net');
        }

        if (cmd === 'admins') return sock.sendMessage(from, { text: '🛡️ *ADMINS:*\n\n' + admins.map(a => '👮 @' + a.id.split('@').at(0)).join('\n'), mentions: admins.map(a => a.id) }, { quoted: msg });
        if (cmd === 'infogrupo') return reply('📌 *Nome:* ' + meta.subject + '\n👥 *Membros:* ' + meta.participants.length + '\n📝 *Descrição:* ' + (meta.desc || 'Sem descrição'));
        if (cmd === 'regras') return reply('📜 *REGRAS:*\n\n' + (meta.desc || 'Nenhuma regra definida.'));
        if (isAdmin && cmd === "add") { let num = (partes.at(0) || "").replace(/\D/g, ""); if (num.length === 9 && num.startsWith("9")) num = "244" + num; if (num.length < 10) return reply("Ex: !add 923456789"); const resp = await sock.groupParticipantsUpdate(from, [num + "@s.whatsapp.net"], "add"); const st = String(resp?.at(0)?.status || ""); if (st === "200") return reply("Membro adicionado com sucesso!"); if (st === "409") return reply("Este numero ja esta no grupo."); const code = await pegarCodigoGrupo(sock, from); return reply("Nao foi possivel adicionar direto (codigo " + (st || "privacidade") + "). Convite: https://whatsapp.com" + code); } if (isAdmin && (cmd === "ban" || cmd === "promover" || cmd === "rebaixar")) { if (!target) return reply("Marca ou responde ao utilizador."); const tc = limparId(target); const enc = meta.participants.find(u => [limparId(u.id), limparId(u.lid), limparId(u.phoneNumber)].includes(tc)); const jidReal = enc ? enc.id : target; const acao = cmd === "ban" ? "remove" : (cmd === "promover" ? "promote" : "demote"); const resp = await sock.groupParticipantsUpdate(from, [jidReal], acao); const st = String(resp?.at(0)?.status || ""); if (st && st !== "200") return reply("WhatsApp recusou (codigo " + st + "). Verifique se o bot e Admin!"); const txt = cmd === "ban" ? getCfg(from).textoDespedida : (cmd === "promover" ? getCfg(from).textoPromover : getCfg(from).textoRebaixar); return enviarComFoto(sock, from, jidReal, txt); } if (isAdmin && cmd === "warn") { if (!target) return reply("Marca ou responde ao utilizador."); const ch = from + ":" + target; const qtd = (avisos.get(ch) || 0) + 1; if (qtd >= 3) { avisos.delete(ch); await sock.groupParticipantsUpdate(from, [target], "remove"); return enviarComFoto(sock, from, target, getCfg(from).textoDespedida); } avisos.set(ch, qtd); return reply("?? *ADVERTENCIA (" + qtd + "/3)*"); } if (!isAdmin) return reply('❌ Apenas administradores podem usar este comando!');

        if (cmd === 'marcar' || cmd === 'tagall' || cmd === 'todos') {
            const membros = meta.participants.filter(m => !m.admin).map(m => m.id || m.jid || m.lid);
            if (!membros.length) return reply('❌ O grupo só possui administradores!');
            let texto = '🌙 *Marcando membros do grupo*';
            if (argTexto) texto += `\n\n📝 *Mensagem:* ${argTexto}\n`;
            texto += `\n${membros.map(u => `» @${u?.split('@').at(0) || u}`).join('\n')}`;
            return sock.sendMessage(from, { text: texto, mentions: membros }, { quoted: msg });
        }

        if (cmd === 'bc') return sock.sendMessage(from, { text: '📢 *AVISO:*\n\n' + (argTexto || 'Atenção!'), mentions: meta.participants.map(x => x.id) });
        if (cmd === 'limparchat') return sock.sendMessage(from, { text: '🧹 *Chat limpo!*\n' + '\n'.repeat(65) + '✨ *Tela limpa!*' });
        if (cmd === 'sorteio') {
            const v = meta.participants.at(Math.floor(Math.random() * meta.participants.length)).id;
            return sock.sendMessage(from, { text: `🎉 *SORTEIO:* ${argTexto || 'Prêmio'}\n🏆 *Vencedor:* @${v.split('@').at(0)}!`, mentions: [v] }, { quoted: msg });
        }
        if (cmd === 'enquete') {
            const itens = argTexto.split('|').map(s => s.trim()).filter(Boolean);
            if (itens.length < 3) return reply(`⚠️ Formato: *${p}enquete Pergunta | Op1 | Op2*`);
            return sock.sendMessage(from, { poll: { name: itens.at(0), values: itens.slice(1, 13), selectableCount: 1 } });
        }
        if (cmd === 'rankativos') {
            const top = Object.entries(db.contagemMsgs[from] || {}).sort((a, b) => b.at(1) - a.at(1)).slice(0, 10);
            if (!top.length) return reply('📊 Sem contagem.');
            return sock.sendMessage(from, { text: '🏆 *TOP ATIVOS:*\n\n' + top.map(([id, qtd], i) => `${i + 1}º - @${id}: *${qtd} msgs*`).join('\n'), mentions: top.map(([id]) => id + '@s.whatsapp.net') }, { quoted: msg });
        }
        if (cmd === 'inativos') {
            const mapa = db.contagemMsgs[from] || {};
            const fant = meta.participants.filter(u => !mapa[limparId(u.id)] && !mapa[limparId(u.lid)]);
            if (!fant.length) return reply('🎉 Nenhum inativo!');
            return sock.sendMessage(from, { text: `👻 *INATIVOS (${fant.length}):*\n\n` + fant.slice(0, 25).map(u => '👻 @' + u.id.split('@').at(0)).join('\n'), mentions: fant.map(u => u.id) }, { quoted: msg });
        }

        if (cmd === 'setbemvindo' && argTexto) { getCfg(from).textoBemVindo = argTexto; getCfg(from).bemvindo = true; salvarDB(); return reply('✅ *Boas-vindas salva!*'); }
        if (cmd === 'setdespedida' && argTexto) { getCfg(from).textoDespedida = argTexto; getCfg(from).bemvindo = true; salvarDB(); return reply('✅ *Despedida salva!*'); }
        if (cmd === 'setpromover' && argTexto) { getCfg(from).textoPromover = argTexto; salvarDB(); return reply('✅ *Promoção salva!*'); }
        if (cmd === 'setrebaixar' && argTexto) { getCfg(from).textoRebaixar = argTexto; salvarDB(); return reply('✅ *Rebaixamento salva!*'); }

        if (['antilink', 'bemvindo', 'antipalavrao', 'anti+18', 'anti18', 'antiflood', 'antisticker'].includes(cmd)) {
            const op = (partes.at(0) || '').toLowerCase();
            const chave = (cmd === 'anti+18' || cmd === 'anti18') ? 'anti18' : cmd;
            if (op === 'on' || op === 'off') { getCfg(from)[chave] = (op === 'on'); salvarDB(); return reply(`✅ *${cmd.toUpperCase()}:* ${op.toUpperCase()}`); }
            return reply(`⚠️ Usa: *${p}${cmd} on* ou *off*`);
        }

        if (cmd === 'trancarcall') {
            const op = (partes.at(0) || '').toLowerCase();
            if (op === 'on') { getCfg(from).trancarcall = true; salvarDB(); await sock.groupSettingUpdate(from, 'announcement'); return reply('🔐 *CALL TRANCADA!* Grupo fechado e ninguém sai!'); }
            if (op === 'off') { getCfg(from).trancarcall = false; salvarDB(); await sock.groupSettingUpdate(from, 'not_announcement'); return reply('🔓 *CALL DESTRANCADA!*'); }
            return reply(`⚠️ Usa: *${p}trancarcall on* ou *off*`);
        }
        if (cmd === 'mutar') {
            const mins = parseInt(partes.at(0));
            if (!mins || mins <= 0 || mins > 1440) return reply(`⚠️ Ex: *${p}mutar 5*`);
            await sock.groupSettingUpdate(from, 'announcement');
            await reply(`⏳ *Fechado por ${mins} min!*`);
            setTimeout(async () => { try { await sock.groupSettingUpdate(from, 'not_announcement'); await sock.sendMessage(from, { text: '🔓 *Grupo reaberto!*' }); } catch {} }, mins * 60000);
            return true;
        }
        if (cmd === 'linkgp') { const code = await pegarCodigoGrupo(sock, from); return sock.sendMessage(from, { text: `🔗 *Link:*\nhttps://whatsapp.com{code}`, linkPreview: false }, { quoted: msg }); }
        if (cmd === 'resetlink') { const novo = await sock.groupRevokeInvite(from) || await pegarCodigoGrupo(sock, from); return sock.sendMessage(from, { text: `🔄 *Novo Link:*\nhttps://whatsapp.com{novo}`, linkPreview: false }, { quoted: msg }); }
        if (cmd === 'abrir') { await sock.groupSettingUpdate(from, 'not_announcement'); return reply('🔓 *Grupo aberto!*'); }
        if (cmd === 'fechar') { await sock.groupSettingUpdate(from, 'announcement'); return reply('🔒 *Grupo fechado!*'); }
        if (cmd === 'apagar') {
            if (!ctx?.quotedMessage) return reply('⚠️ Responda à mensagem que deseja apagar.');
            return sock.sendMessage(from, { delete: { remoteJid: from, fromMe: false, id: ctx.stanzaId, participant: ctx.participant } });
        }
        if (cmd === 'warn') {
            if (!target) return reply('⚠️ Marca ou responde ao utilizador.');
            const ch = from + ':' + target;
            const qtd = (avisos.get(ch) || 0) + 1;
            if (qtd >= 3) { avisos.delete(ch); await sock.groupParticipantsUpdate(from, [target], 'remove'); return enviarComFoto(sock, from, target, getCfg(from).textoDespedida); }
return true; } } catch (e) { return reply("Erro: " + e.message); } } module.exports = { executarGrupo, getCfg, limparId };




