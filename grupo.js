const { db, salvarDB } = require('./database');

const floodMap = new Map();
const limparId = (j) => (j || '').split('@').at(0).split(':').at(0).replace(/\D/g, '');

const listaPalavroes = [
    // Português & Gírias (Angola / Brasil / Portugal)
    'caralho', 'caralhos', 'krl', 'cona', 'conas', 'puta', 'putas', 'puto', 'putos',
    'fdp', 'filho da puta', 'filha da puta', 'filhos da puta', 'foda', 'fodas',
    'foda-se', 'fodase', 'foder', 'fuder', 'fudido', 'fodido', 'arrombado', 'arrombada',
    'buceta', 'boceta', 'xoxota', 'pica', 'rola', 'viado', 'bicha', 'paneleiro',
    'corno', 'corna', 'vagabunda', 'vagabundo', 'desgracado', 'desgraçado',
    'merda', 'merdas', 'bosta', 'cuzao', 'cuzão', 'cu', 'vsf', 'tnc', 'pqp', 'cabrao', 'cabrão',
    // Inglês
    'fuck', 'fucking', 'fucker', 'motherfucker', 'mf', 'bitch', 'bitches',
    'shit', 'bullshit', 'asshole', 'dick', 'cock', 'pussy', 'cunt',
    'whore', 'slut', 'bastard', 'wanker', 'stfu', 'wtf', 'retard'
];

const listaAdulto18 = [
    'pornhub', 'xvideos', 'xnxx', 'onlyfans', 'redtube', 'youporn', 'xhamster',
    'hentai', 'pornografia', 'porno', 'pornô', 'porn', 'nudes', 'nude', 'sexo', 'sex',
    'xxx', '+18', 'nsfw', 'pack +18', 'putaria', 'boquete', 'blowjob',
    'punheta', 'siririca', 'masturbacao', 'masturbação', 'orgia', 'strip', 'erotico', 'erótico'
];

const norm = (t) => (t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

async function isUsuarioAdmin(sock, from, sender) {
    try {
        const meta = await sock.groupMetadata(from);
        const sNum = limparId(sender);
        const part = meta.participants.find(u => [limparId(u.id), limparId(u.lid), limparId(u.phoneNumber)].includes(sNum));
        return Boolean(part && (part.admin === 'admin' || part.admin === 'superadmin'));
    } catch { return false; }
}

async function punirInfrator(sock, msg, from, sender, motivo) {
    try {
        await sock.sendMessage(from, { delete: msg.key });
    } catch {}
    try {
        await sock.groupParticipantsUpdate(from, [sender], 'remove');
        await sock.sendMessage(from, {
            text: `🚨 *TOLERÂNCIA ZERO (${motivo})!*\n🗑️ Mensagem apagada e @${limparId(sender)} foi *removido(a)* do grupo.`,
            mentions: [sender]
        });
    } catch {
        await sock.sendMessage(from, {
            text: `⚠️ *ALERTA (${motivo})!*\n🗑️ Mensagem de @${limparId(sender)} apagada. _(Não foi possível remover o membro — verifique se o bot é ADM)._`,
            mentions: [sender]
        });
    }
}

async function verificarModeracao(sock, msg, from, texto, sender, isDono, cfg) {
    if (isDono) return false;
    const isAdmin = await isUsuarioAdmin(sock, from, sender);
    if (isAdmin) return false;

    const m = msg.message || {};
    const textoCompleto = [
        texto,
        m.imageMessage?.caption,
        m.videoMessage?.caption,
        m.documentMessage?.fileName,
        m.extendedTextMessage?.title,
        m.extendedTextMessage?.description
    ].filter(Boolean).join(' ');

    const limpo = norm(textoCompleto);
    const palavras = limpo.split(/[^a-z0-9+]+/).filter(Boolean);

    // 1. Anti-Link
    if (cfg.antilink && /(https?:\/\/|chat\.whatsapp\.com|wa\.me\/|t\.me\/|www\.)/i.test(textoCompleto)) {
        await punirInfrator(sock, msg, from, sender, 'ANTI-LINK');
        return true;
    }

    // 2. Anti-Palavrão (PT e Inglês — apaga e remove o membro)
    if (cfg.antipalavrao) {
        const achouPalavrao = listaPalavroes.some(p => {
            const pn = norm(p);
            return pn.includes(' ') || pn.includes('-') ? limpo.includes(pn) : palavras.includes(pn);
        });
        if (achouPalavrao) {
            await punirInfrator(sock, msg, from, sender, 'ANTI-PALAVRÃO');
            return true;
        }
    }

    // 3. Anti-+18 (apaga e remove o membro)
    if (cfg.anti18) {
        const achou18 = listaAdulto18.some(p => {
            const pn = norm(p);
            return pn.includes(' ') || pn.includes('+') ? limpo.includes(pn) : palavras.includes(pn);
        });
        const isViewOnce = Boolean(m.viewOnceMessage || m.viewOnceMessageV2 || m.imageMessage?.viewOnce || m.videoMessage?.viewOnce);
        if (achou18 || isViewOnce) {
            await punirInfrator(sock, msg, from, sender, 'ANTI+18');
            return true;
        }
    }

    // 4. Anti-Sticker
    if (cfg.antisticker && m.stickerMessage) {
        try { await sock.sendMessage(from, { delete: msg.key }); } catch {}
        return true;
    }

    // 5. Anti-Flood
    if (cfg.antiflood) {
        const chave = `${from}_${limparId(sender)}`;
        const agora = Date.now();
        const reg = floodMap.get(chave) || [];
        const recentes = reg.filter(t => agora - t < 5000);
        recentes.push(agora);
        floodMap.set(chave, recentes);
        if (recentes.length >= 5) {
            floodMap.delete(chave);
            await punirInfrator(sock, msg, from, sender, 'ANTI-FLOOD');
            return true;
        }
    }

    return false;
}

async function executarGrupo(sock, msg, from, cmd, partes, argTexto, sender, isAdmin, isBotAdmin, isDono, mentionedJid, ctx, reply) {
    const cfg = db.grupos[from] || {};
    const alvo = mentionedJid.at(0) || ctx?.participant;

    const toggleAnti = async (chave, nome) => {
        const st = (partes.at(0) || '').toLowerCase();
        if (!['on', 'off'].includes(st)) return reply(`Use: *!${cmd} on* ou *!${cmd} off*`);
        cfg[chave] = (st === 'on');
        salvarDB();
        return reply(`🛡️ *${nome}:* ${st === 'on' ? '✅ ATIVADO (Apaga e remove infratores)' : '❌ DESATIVADO'}`);
    };

    if (cmd === 'antilink') return toggleAnti('antilink', 'ANTI-LINK');
    if (cmd === 'antipalavrao') return toggleAnti('antipalavrao', 'ANTI-PALAVRÃO');
    if (cmd === 'anti+18' || cmd === 'anti18') return toggleAnti('anti18', 'ANTI+18');
    if (cmd === 'antiflood') return toggleAnti('antiflood', 'ANTI-FLOOD');
    if (cmd === 'antisticker') return toggleAnti('antisticker', 'ANTI-STICKER');
    if (cmd === 'bemvindo') return toggleAnti('bemvindo', 'BOAS-VINDAS');
    if (cmd === 'trancarcall') return toggleAnti('trancarcall', 'CHAMADA/SALA TRANCADA');

    if (cmd === 'ban' || cmd === 'kick') {
        if (!alvo) return reply('Marque ou responda a quem deseja banir! Ex: *!ban @user*');
        await sock.groupParticipantsUpdate(from, [alvo], 'remove');
        return sock.sendMessage(from, { text: `🔨 @${limparId(alvo)} foi removido(a) do grupo!`, mentions: [alvo] });
    }

    if (cmd === 'add') {
        const num = argTexto.replace(/\D/g, '');
        if (!num) return reply('Digite o número com DDI! Ex: *!add 244923456789*');
        await sock.groupParticipantsUpdate(from, [`${num}@s.whatsapp.net`], 'add');
        return reply(`✅ Solicitação de entrada enviada para *+${num}*.`);
    }

    if (cmd === 'promover') {
        if (!alvo) return reply('Marque quem será promovido! Ex: *!promover @user*');
        await sock.groupParticipantsUpdate(from, [alvo], 'promote');
        return sock.sendMessage(from, { text: `👑 @${limparId(alvo)} agora é Administrador!`, mentions: [alvo] });
    }

    if (cmd === 'rebaixar') {
        if (!alvo) return reply('Marque quem será rebaixado! Ex: *!rebaixar @user*');
        await sock.groupParticipantsUpdate(from, [alvo], 'demote');
        return sock.sendMessage(from, { text: `📉 @${limparId(alvo)} não é mais Administrador.`, mentions: [alvo] });
    }

    if (cmd === 'apagar' || cmd === 'del') {
        if (!ctx?.stanzaId) return reply('Responda à mensagem que deseja apagar com *!apagar*');
        await sock.sendMessage(from, { delete: { remoteJid: from, fromMe: false, id: ctx.stanzaId, participant: ctx.participant } });
        return true;
    }

    if (cmd === 'abrir') {
        await sock.groupSettingUpdate(from, 'not_announcement');
        return reply('🔓 *GRUPO ABERTO!* Todos os membros podem enviar mensagens.');
    }

    if (cmd === 'fechar') {
        await sock.groupSettingUpdate(from, 'announcement');
        return reply('🔒 *GRUPO FECHADO!* Apenas Administradores podem enviar mensagens.');
    }

    if (cmd === 'todos' || cmd === 'tagall') {
        const meta = await sock.groupMetadata(from);
        const mencoes = meta.participants.map(u => u.id);
        return sock.sendMessage(from, { text: `📢 *CHAMADA GERAL:* ${argTexto || 'Atenção todos!'}\n\n${mencoes.map(j => `@${limparId(j)}`).join(' ')}`, mentions: mencoes });
    }

    if (cmd === 'marcar') {
        const meta = await sock.groupMetadata(from);
        const comuns = meta.participants.filter(u => !u.admin).map(u => u.id);
        return sock.sendMessage(from, { text: `📣 *AVISO AOS MEMBROS:* ${argTexto || ''}\n\n${comuns.map(j => `@${limparId(j)}`).join(' ')}`, mentions: comuns });
    }

    if (cmd === 'linkgp') {
        const code = await sock.groupInviteCode(from);
        return reply(`🔗 *LINK DO GRUPO:*\nhttps://whatsapp.com{code}`);
    }

    if (cmd === 'resetlink') {
        await sock.groupRevokeInvite(from);
        return reply('🔄 *Link do grupo redefinido com sucesso!*');
    }

    if (cmd === 'regras') {
        const meta = await sock.groupMetadata(from);
        return reply(`📜 *REGRAS DE ${meta.subject.toUpperCase()}:*\n\n${meta.desc || 'Nenhuma regra definida na descrição do grupo.'}`);
    }

    if (cmd === 'infogrupo') {
        const meta = await sock.groupMetadata(from);
        return reply(`ℹ️ *TELEMETRIA DO GRUPO:*\n➣ *Nome:* ${meta.subject}\n➣ *Membros:* ${meta.participants.length}\n➣ *Anti-Link:* ${cfg.antilink ? 'ON' : 'OFF'}\n➣ *Anti-Palavrão:* ${cfg.antipalavrao ? 'ON' : 'OFF'}\n➣ *Anti+18:* ${cfg.anti18 ? 'ON' : 'OFF'}`);
    }

    if (cmd === 'setbemvindo') { cfg.textoBemVindo = argTexto; salvarDB(); return reply('✅ Texto de boas-vindas atualizado!'); }
    if (cmd === 'setdespedida') { cfg.textoDespedida = argTexto; salvarDB(); return reply('✅ Texto de despedida atualizado!'); }
