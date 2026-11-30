const { db, salvarDB } = require('./database');

const floodMap = new Map();
const limparId = (j) => String(j || '').split('@').at(0).split(':').at(0).split('').filter(c => c >= '0' && c <= '9').join('');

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

const padroesLink = ['http://', 'https://', 'www.', '://whatsapp.com', 'wa.me/', 't.me/', 'youtu.be/', '.com/', '.net/', '.org/', '.ao/', '.br/'];

function norm(t) {
    return String(t || '').toLowerCase().normalize('NFD').split('').filter(c => c.charCodeAt(0) < 768 || c.charCodeAt(0) > 879).join('');
}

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
    } catch {
        return null;
    }
}

async function apagarMensagem(sock, msg, from, sender) {
    try {
        await sock.sendMessage(from, { delete: { remoteJid: from, fromMe: false, id: msg.key.id, participant: msg.key.participant || sender } });
    } catch {
        try {
            await sock.sendMessage(from, { delete: msg.key });
        } catch {}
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
        if (!from || !from.endsWith('@g.us') || isDono || msg.key.fromMe) return false;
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

        const textoCompleto = [texto, m.conversation, m.extendedTextMessage?.text, m.imageMessage?.caption, m.videoMessage?.caption, m.documentMessage?.caption, m.extendedTextMessage?.matchedText].filter(Boolean).join(' ');
        const limpo = norm(textoCompleto);
        const palavras = limpo.split(' ').map(w => w.replace(/[.,!?;:()]/g, '')).filter(Boolean);

        if (cfg.antilink && padroesLink.some(lk => limpo.includes(lk))) {
            await punirInfrator(sock, msg, from, realSender, partReal, 'ANTI-LINK');
            return true;
        }

        if (cfg.antipalavrao && textoCompleto) {
            const achou = listaPalavroes.some(p => {
                const pn = norm(p);
                return (pn.includes(' ') || pn.includes('-')) ? limpo.includes(pn) : palavras.includes(pn);
            });
            if (achou) {
                await punirInfrator(sock, msg, from, realSender, partReal, 'ANTI-PALAVRÃO');
                return true;
            }
        }

        if (cfg.anti18) {
            const achou18 = listaAdulto18.some(p => {
                const pn = norm(p);
                return (pn.includes(' ') || pn.includes('+')) ? limpo.includes(pn) : palavras.includes(pn);
            });
            if (achou18 || msg.message?.viewOnceMessage || msg.message?.viewOnceMessageV2) {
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
    } catch {
        return false;
    }
}

async function executarGrupo(sock, msg, from, cmd, partes, argTexto, sender, isAdmin, isBotAdmin, isDono, mentionedJid, ctx, reply) {
    const cfg = garantirCfg(from);
    const alvo = (Array.isArray(mentionedJid) ? mentionedJid.at(0) : null) || ctx?.participant;

    const toggleAnti = async (chave, nome) => {
        const st = ((Array.isArray(partes) ? partes.at(0) : '') || argTexto || '').trim().toLowerCase();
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
    if (cmd === 'trancarcall' || cmd === 'anticall') return toggleAnti('trancarcall', 'ANTI-CALL');

    if (cmd === 'ban' || cmd === 'kick') {
        if (!alvo) return reply('Marque alguém! Ex: *!ban @user*');
        const jidBan = (await obterParticipanteReal(sock, from, alvo))?.id || alvo;
        await sock.groupParticipantsUpdate(from, [jidBan], 'remove');
        return sock.sendMessage(from, { text: `🔨 @${limparId(jidBan)} foi removido(a)!`, mentions: [jidBan] });
    }
    if (cmd === 'add') {
        const num = limparId(argTexto);
        if (!num) return reply('Ex: *!add 244923456789*');
        await sock.groupParticipantsUpdate(from, [`${num}@s.whatsapp.net`], 'add');
        return reply(`✅ Convite enviado para *+${num}*.`);
    }
    if (cmd === 'promover') {
        if (!alvo) return reply('Ex: *!promover @user*');
        const jidProm = (await obterParticipanteReal(sock, from, alvo))?.id || alvo;
        await sock.groupParticipantsUpdate(from, [jidProm], 'promote');
        return sock.sendMessage(from, { text: `👑 @${limparId(jidProm)} agora é ADM!`, mentions: [jidProm] });
    }
    if (cmd === 'rebaixar') {
        if (!alvo) return reply('Ex: *!rebaixar @user*');
        const jidReb = (await obterParticipanteReal(sock, from, alvo))?.id || alvo;
        await sock.groupParticipantsUpdate(from, [jidReb], 'demote');
        return sock.sendMessage(from, { text: `📉 @${limparId(jidReb)} rebaixado.`, mentions: [jidReb] });
    }
    if (cmd === 'apagar' || cmd === 'del') {
        if (!ctx?.stanzaId) return reply('Responda à mensagem com *!apagar*');
        await sock.sendMessage(from, { delete: { remoteJid: from, fromMe: false, id: ctx.stanzaId, participant: ctx.participant } });
        return true;
    }
    if (cmd === 'abrir') {
        await sock.groupSettingUpdate(from, 'not_announcement');
        return reply('🔓 *GRUPO ABERTO!*');
    }
    if (cmd === 'fechar') {
        await sock.groupSettingUpdate(from, 'announcement');
        return reply('🔒 *GRUPO FECHADO!*');
    }
    if (cmd === 'todos' || cmd === 'tagall') {
        const meta = await sock.groupMetadata(from);
        const mencoes = meta.participants.map(u => u.id);
        return sock.sendMessage(from, { text: `📢 *CHAMADA GERAL:* ${argTexto || ''}\n\n${mencoes.map(j => `@${limparId(j)}`).join(' ')}`, mentions: mencoes });
    }
    if (cmd === 'marcar') {
