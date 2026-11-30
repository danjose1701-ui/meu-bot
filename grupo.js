const { db, salvarDB } = require('./database');

const floodMap = new Map();
const limparId = (j) => (j || '').split('@').at(0).split(':').at(0).replace(/\D/g, '');

const listaPalavroes = [
    'caralho', 'krl', 'cona', 'puta', 'puto', 'fdp', 'filho da puta', 'filha da puta',
    'foda', 'fodas', 'fodase', 'foda-se', 'foder', 'fuder', 'fudido', 'fodido',
    'arrombado', 'arrombada', 'buceta', 'boceta', 'xoxota', 'pica', 'rola',
    'viado', 'bicha', 'paneleiro', 'corno', 'corna', 'vagabunda', 'vagabundo',
    'desgracado', 'merda', 'bosta', 'cuzao', 'vsf', 'tnc', 'pqp', 'cabrao',
    'fuck', 'fucking', 'fucker', 'motherfucker', 'bitch', 'shit', 'bullshit',
    'asshole', 'dick', 'cock', 'pussy', 'cunt', 'whore', 'slut', 'bastard', 'wanker', 'stfu'
];

const listaAdulto18 = [
    'pornhub', 'xvideos', 'xnxx', 'onlyfans', 'redtube', 'youporn', 'xhamster',
    'hentai', 'pornografia', 'porno', 'porn', 'nudes', 'nude', 'sexo', 'sex',
    'xxx', '+18', 'nsfw', 'putaria', 'boquete', 'blowjob', 'punheta', 'siririca',
    'masturbacao', 'orgia', 'strip', 'erotico', 'transar', 'trepar', 'pelada', 'pelado', 'tesao'
];

// Normaliza acentos e reduz letras repetidas (ex: "caralhooo" -> "caralho", "conaaa" -> "cona")
const norm = (t) => (t || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/(.)\1{2,}/g, '$1');

async function obterParticipanteReal(sock, from, sender) {
    try {
        const meta = await sock.groupMetadata(from);
        const sNum = limparId(sender);
        const part = meta.participants.find(u =>
            [limparId(u.id), limparId(u.lid), limparId(u.phoneNumber)].some(x => x && x === sNum)
        );
        return part || null;
    } catch { return null; }
}

async function punirInfrator(sock, msg, from, sender, partReal, motivo) {
    try {
        await sock.sendMessage(from, {
            delete: {
                remoteJid: from,
                fromMe: false,
                id: msg.key.id,
                participant: msg.key.participant || sender
            }
        });
    } catch {}

    const jidExpulsar = partReal?.id || sender;
    try {
        await sock.groupParticipantsUpdate(from, [jidExpulsar], 'remove');
        await sock.sendMessage(from, {
            text: `🚨 *TOLERÂNCIA ZERO (${motivo})!*\n🗑️ Mensagem imprópria apagada e @${limparId(jidExpulsar)} foi *removido(a)* do grupo.`,
            mentions: [jidExpulsar]
        });
    } catch {
        await sock.sendMessage(from, {
            text: `⚠️ *ALERTA (${motivo})!*\n🗑️ Mensagem de @${limparId(jidExpulsar)} apagada. _(Promova o bot a Administrador para expulsar automaticamente)._`,
            mentions: [jidExpulsar]
        });
    }
}

async function verificarModeracao(sock, msg, from, texto, sender, isDono, cfg) {
    if (isDono || msg.key.fromMe) return false;

    const partReal = await obterParticipanteReal(sock, from, sender);
    if (partReal && (partReal.admin === 'admin' || partReal.admin === 'superadmin')) return false;

    let m = msg.message || {};
    if (m.ephemeralMessage?.message) m = m.ephemeralMessage.message;

    const textoCompleto = [
        texto,
        m.conversation,
        m.extendedTextMessage?.text,
        m.imageMessage?.caption,
        m.videoMessage?.caption,
        m.documentMessage?.caption,
        m.documentMessage?.fileName,
        m.extendedTextMessage?.title,
        m.extendedTextMessage?.description
    ].filter(Boolean).join(' ');

    const limpo = norm(textoCompleto);
    const palavras = limpo.split(/[^a-z0-9+]+/).filter(Boolean);

    if (cfg.antilink && /(https?:\/\/|chat\.whatsapp\.com|wa\.me\/|t\.me\/|www\.)/i.test(textoCompleto)) {
        await punirInfrator(sock, msg, from, sender, partReal, 'ANTI-LINK');
        return true;
    }

    if (cfg.antipalavrao) {
        const achouPalavrao = listaPalavroes.some(p => {
            const pn = norm(p);
            if (pn.includes(' ') || pn.includes('-')) return limpo.includes(pn);
            return palavras.includes(pn) || palavras.some(w => w.startsWith(pn) && w.length <= pn.length + 2);
        });
        if (achouPalavrao) {
            await punirInfrator(sock, msg, from, sender, partReal, 'ANTI-PALAVRÃO');
            return true;
        }
    }

    if (cfg.anti18) {
        const achou18 = listaAdulto18.some(p => {
            const pn = norm(p);
            if (pn.includes(' ') || pn.includes('+')) return limpo.includes(pn);
            return palavras.includes(pn) || palavras.some(w => w.startsWith(pn) && w.length <= pn.length + 2);
        });
        const isViewOnce = Boolean(m.viewOnceMessage || m.viewOnceMessageV2 || m.viewOnceMessageV2Extension || m.imageMessage?.viewOnce || m.videoMessage?.viewOnce);
        if (achou18 || isViewOnce) {
            await punirInfrator(sock, msg, from, sender, partReal, 'ANTI+18');
            return true;
        }
    }

    if (cfg.antisticker && m.stickerMessage) {
        try {
            await sock.sendMessage(from, {
                delete: { remoteJid: from, fromMe: false, id: msg.key.id, participant: msg.key.participant || sender }
            });
        } catch {}
        return true;
    }

    if (cfg.antiflood) {
        const chave = `${from}_${limparId(sender)}`;
        const agora = Date.now();
        const reg = floodMap.get(chave) || [];
        const recentes = reg.filter(t => agora - t < 5000);
        recentes.push(agora);
        floodMap.set(chave, recentes);
        if (recentes.length >= 5) {
            floodMap.delete(chave);
            await punirInfrator(sock, msg, from, sender, partReal, 'ANTI-FLOOD');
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
        return reply(`🛡️ *${nome}:* ${st === 'on' ? '✅ ATIVADO (Apaga mensagens e remove infratores)' : '❌ DESATIVADO'}`);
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
        const partAlvo = await obterParticipanteReal(sock, from, alvo);
        const jidBan = partAlvo?.id || alvo;
        await sock.groupParticipantsUpdate(from, [jidBan], 'remove');
        return sock.sendMessage(from, { text: `🔨 @${limparId(jidBan)} foi removido(a) do grupo!`, mentions: [jidBan] });
    }

    if (cmd === 'add') {
        const num = argTexto.replace(/\D/g, '');
        if (!num) return reply('Digite o número com DDI! Ex: *!add 244923456789*');
        await sock.groupParticipantsUpdate(from, [`${num}@s.whatsapp.net`], 'add');
        return reply(`✅ Solicitação de entrada enviada para *+${num}*.`);
    }

    if (cmd === 'promover') {
        if (!alvo) return reply('Marque quem será promovido! Ex: *!promover @user*');
        const partAlvo = await obterParticipanteReal(sock, from, alvo);
        const jidProm = partAlvo?.id || alvo;
        await sock.groupParticipantsUpdate(from, [jidProm], 'promote');
        return sock.sendMessage(from, { text: `👑 @${limparId(jidProm)} agora é Administrador!`, mentions: [jidProm] });
    }

    if (cmd === 'rebaixar') {
        if (!alvo) return reply('Marque quem será rebaixado! Ex: *!rebaixar @user*');
        const partAlvo = await obterParticipanteReal(sock, from, alvo);
        const jidReb = partAlvo?.id || alvo;
        await sock.groupParticipantsUpdate(from, [jidReb], 'demote');
        return sock.sendMessage(from, { text: `📉 @${limparId(jidReb)} não é mais Administrador.`, mentions: [jidReb] });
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
