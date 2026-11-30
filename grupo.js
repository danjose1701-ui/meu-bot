const { db, salvarDB } = require('./database');

const floodMap = new Map();
const limparId = (j) => String(j || '').split('@').at(0).split(':').at(0).replace(/\D/g, '');

const listaPalavroes = [
    'caralho', 'krl', 'cona', 'puta', 'puto', 'fdp', 'filho da puta', 'filha da puta',
    'foda', 'fodas', 'fodase', 'foda-se', 'foder', 'fuder',
    'arrombado', 'arrombada', 'buceta', 'boceta', 'xoxota', 'rola',
    'viado', 'bicha', 'paneleiro', 'vagabunda', 'vagabundo',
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

const norm = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/(.)\1{2,}/g, '$1');

function garantirCfg(from) {
    if (!db.grupos) db.grupos = {};
    if (!db.grupos[from]) {
        db.grupos[from] = {
            antilink: false, antipalavrao: false, anti18: false,
            antiflood: false, antisticker: false, bemvindo: false,
            trancarcall: false, privacidadeOn: false,
            textoBemVindo: '👋 Bem-vindo(a) @user ao grupo!',
            textoDespedida: '🚪 @user saiu do grupo.',
            textoPromover: '👑 @user agora é Administrador!',
            textoRebaixar: '📉 @user deixou de ser Administrador.'
        };
    }
    return db.grupos[from];
}

async function obterParticipanteReal(sock, from, sender) {
    try {
        const meta = await sock.groupMetadata(from);
        const sNum = limparId(sender);
        return meta.participants.find(u => [limparId(u.id), limparId(u.lid), limparId(u.phoneNumber)].some(x => x && x === sNum)) || null;
    } catch { return null; }
}

async function apagarMensagem(sock, msg, from, sender) {
    try {
        await sock.sendMessage(from, { delete: { remoteJid: from, fromMe: false, id: msg.key.id, participant: msg.key.participant || sender } });
    } catch {
        try { await sock.sendMessage(from, { delete: msg.key }); } catch {}
    }
}

async function punirInfrator(sock, msg, from, sender, partReal, motivo) {
    await apagarMensagem(sock, msg, from, sender);
    const jidExpulsar = partReal?.id || sender;
    try {
        await sock.groupParticipantsUpdate(from, [jidExpulsar], 'remove');
        await sock.sendMessage(from, { text: `🚨 *${motivo} ATIVADO!*\n🗑️ Mensagem apagada e @${limparId(jidExpulsar)} foi *removido(a)* do grupo.`, mentions: [jidExpulsar] });
    } catch {
        await sock.sendMessage(from, { text: `⚠️ *${motivo}:* Mensagem de @${limparId(jidExpulsar)} apagada!`, mentions: [jidExpulsar] });
    }
}

async function verificarModeracao(sock, msg, from, texto, sender, isDono) {
    try {
        if (!from || !from.endsWith('@g.us')) return false;
        if (isDono || msg.key.fromMe) return false;

        const cfg = garantirCfg(from);
        if (!cfg.antilink && !cfg.antipalavrao && !cfg.anti18 && !cfg.antisticker && !cfg.antiflood) return false;

        const realSender = sender || msg.key.participant || msg.key.participantAlt || '';
        const partReal = await obterParticipanteReal(sock, from, realSender);
        if (partReal && (partReal.admin === 'admin' || partReal.admin === 'superadmin')) return false;

        let m = msg.message || {};
        if (m.ephemeralMessage?.message) m = m.ephemeralMessage.message;
        if (m.viewOnceMessage?.message) m = m.viewOnceMessage.message;
        if (m.viewOnceMessageV2?.message) m = m.viewOnceMessageV2.message;

        if (cfg.antisticker && (m.stickerMessage || msg.message?.stickerMessage)) {
            await apagarMensagem(sock, msg, from, realSender);
            return true;
        }

        const textoCompleto = [
            texto, m.conversation, m.extendedTextMessage?.text, m.imageMessage?.caption,
            m.videoMessage?.caption, m.documentMessage?.caption, m.documentMessage?.fileName,
            m.extendedTextMessage?.title, m.extendedTextMessage?.description, m.extendedTextMessage?.matchedText
        ].filter(Boolean).join(' ');

        const limpo = norm(textoCompleto);
        const palavras = limpo.split(/[^a-z0-9+]+/).filter(Boolean);

        if (cfg.antilink && /(https?:\/\/|chat\.whatsapp\.com|wa\.me\/|t\.me\/|youtu\.be\/|www\.|\.com\b|\.net\b|\.org\b|\.ao\b|\.br\b|\.io\b|\.xyz\b)/i.test(textoCompleto)) {
            await punirInfrator(sock, msg, from, realSender, partReal, 'ANTI-LINK');
            return true;
        }

        if (cfg.antipalavrao && textoCompleto) {
            const achou = listaPalavroes.some(p => {
                const pn = norm(p);
                return (pn.includes(' ') || pn.includes('-')) ? limpo.includes(pn) : (palavras.includes(pn) || palavras.some(w => w.startsWith(pn) && w.length <= pn.length + 2));
            });
            if (achou) {
                await punirInfrator(sock, msg, from, realSender, partReal, 'ANTI-PALAVRÃO');
                return true;
            }
        }

        if (cfg.anti18) {
            const achou18 = listaAdulto18.some(p => {
                const pn = norm(p);
                return (pn.includes(' ') || pn.includes('+')) ? limpo.includes(pn) : (palavras.includes(pn) || palavras.some(w => w.startsWith(pn) && w.length <= pn.length + 2));
            });
            const isViewOnce = Boolean(msg.message?.viewOnceMessage || msg.message?.viewOnceMessageV2 || m.imageMessage?.viewOnce || m.videoMessage?.viewOnce);
            if (achou18 || isViewOnce) {
                await punirInfrator(sock, msg, from, realSender, partReal, 'ANTI+18');
                return true;
            }
        }

        if (cfg.antiflood) {
            const chave = `${from}_${limparId(realSender)}`;
            const agora = Date.now();
            const reg = (floodMap.get(chave) || []).filter(t => agora - t < 5000);
            reg.push(agora);
            floodMap.set(chave, reg);
            if (reg.length >= 5) {
                floodMap.delete(chave);
                await punirInfrator(sock, msg, from, realSender, partReal, 'ANTI-FLOOD');
                return true;
            }
        }
        return false;
    } catch { return false; }
}

async function executarGrupo(sock, msg, from, cmd, partes, argTexto, sender, isAdmin, isBotAdmin, isDono, mentionedJid, ctx, reply) {
    const cfg = garantirCfg(from);
    const listaMencoes = Array.isArray(mentionedJid) ? mentionedJid : [];
    const alvo = listaMencoes.at(0) || ctx?.participant;

    const toggleAnti = async (chave, nome) => {
        const primeiroArg = Array.isArray(partes) ? (partes.at(0) || '') : String(partes || '');
        const st = (primeiroArg || argTexto || '').trim().toLowerCase();
        if (!['on', 'off'].includes(st)) return reply(`Use: *!${cmd} on* ou *!${cmd} off*`);
        cfg[chave] = (st === 'on');
        db.grupos[from] = cfg;
        salvarDB();
        return reply(`🛡️ *${nome}:* ${st === 'on' ? '✅ ATIVADO' : '❌ DESATIVADO'}`);
    };

    if (cmd === 'antilink') return toggleAnti('antilink', 'ANTI-LINK');
    if (cmd === 'antipalavrao') return toggleAnti('antipalavrao', 'ANTI-PALAVRÃO');
    if (cmd === 'anti+18' || cmd === 'anti18') return toggleAnti('anti18', 'ANTI+18');
    if (cmd === 'antiflood') return toggleAnti('antiflood', 'ANTI-FLOOD');
    if (cmd === 'antisticker') return toggleAnti('antisticker', 'ANTI-STICKER');
    if (cmd === 'bemvindo') return toggleAnti('bemvindo', 'BOAS-VINDAS');
    if (cmd === 'trancarcall' || cmd === 'anticall') return toggleAnti('trancarcall', 'ANTI-CALL / CHAMADA TRANCADA');

    if (cmd === 'ban' || cmd === 'kick') {
        if (!alvo) return reply('Marque ou responda a quem deseja banir! Ex: *!ban @user*');
        const partAlvo = await obterParticipanteReal(sock, from, alvo);
        const jidBan = partAlvo?.id || alvo;
        await sock.groupParticipantsUpdate(from, [jidBan], 'remove');
        return sock.sendMessage(from, { text: `🔨 @${limparId(jidBan)} foi removido(a) do grupo!`, mentions: [jidBan] });
    }

    if (cmd === 'add') {
        const num = String(argTexto || '').replace(/\D/g, '');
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
