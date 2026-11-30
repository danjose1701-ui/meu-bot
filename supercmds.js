const { configBot } = require('./config');
const limpar = (j) => (j || '').split('@').at(0).split(':').at(0).replace(/\D/g, '');
const afkMap = new Map();

function checarAfk(sock, msg, from, sender, mentionedJid, ctx) {
    const id = limpar(sender);
    if (afkMap.has(id)) {
        const info = afkMap.get(id);
        afkMap.delete(id);
        const mins = Math.max(1, Math.round((Date.now() - info.desde) / 60000));
        sock.sendMessage(from, { text: `👋 *BEM-VINDO(A) DE VOLTA @${id}!*\n⏱️ Ausente por *${mins} min*.`, mentions: [sender] }, { quoted: msg }).catch(() => {});
    }
    const alvos = [...new Set([...(mentionedJid || []), ctx?.participant].filter(Boolean))];
    for (const a of alvos) {
        const aid = limpar(a);
        if (aid !== id && afkMap.has(aid)) {
            const info = afkMap.get(aid);
            const mins = Math.max(1, Math.round((Date.now() - info.desde) / 60000));
            sock.sendMessage(from, { text: `💤 *@${aid} está AUSENTE (AFK)!*\n📝 *Motivo:* ${info.motivo}\n⏱️ *Há:* ${mins} min`, mentions: [a] }, { quoted: msg }).catch(() => {});
        }
    }
}

async function gerenciarSuperCmds(sock, msg, from, cmd, partes, argTexto, sender, mentionedJid, ctx, reply) {
    const id = limpar(sender);
    const alvo = mentionedJid.at(0) || ctx?.participant || sender;
    const idAlvo = limpar(alvo);

    if (cmd === 'afk') {
        const mot = argTexto || 'Sem motivo informado';
        afkMap.set(id, { motivo: mot, desde: Date.now() });
        return reply(`💤 *MODO AFK ATIVADO!*\n📝 *Motivo:* ${mot}`);
    }

    if (cmd === 'traduzir') {
        const lang = partes.at(0);
        const texto = partes.slice(1).join(' ');
        if (!lang || !texto) return reply('Ex: *!traduzir en Olá, como você está?* (use en, pt, es, fr)');
        try {
            const r = await fetch(`https://translated.net{encodeURIComponent(texto)}&langpair=autodetect|${encodeURIComponent(lang)}`);
            const d = await r.json();
            return reply(`🌐 *TRADUTOR NEURAL (${lang.toUpperCase()}):*\n\n${d.responseData?.translatedText || 'Erro ao traduzir.'}`);
        } catch { return reply('Falha no serviço de tradução.'); }
    }

    if (cmd === 'clima') {
        const cidade = argTexto || 'Luanda';
        try {
            const r = await fetch(`https://wttr.in{encodeURIComponent(cidade)}?format=%l:+%c+%t+(Sensação:+%f)+|+Umidade:+%h+|+Vento:+%w&lang=pt`);
            const txt = await r.text();
            return reply(`🌤️ *METEOROLOGIA EM TEMPO REAL:*\n\n${txt.trim()}`);
        } catch { return reply('Não foi possível consultar o clima agora.'); }
    }

    if (cmd === 'calcular' || cmd === 'calc') {
        if (!argTexto) return reply('Ex: *!calcular (25 * 4) + 15*');
        const limpo = argTexto.replace(/[^0-9+\-*/().% ]/g, '');
        if (!limpo) return reply('Expressão matemática inválida.');
        try {
            const res = Function(`"use strict"; return (${limpo})`)();
            return reply(`🧮 *CALCULADORA:*\n➣ *Expressão:* ${limpo}\n➣ *Resultado:* *${res}*`);
        } catch { return reply('Erro ao calcular expressão.'); }
    }

    if (cmd === 'qr') {
        if (!argTexto) return reply('Ex: *!qr https://google.com* ou qualquer texto');
        const url = `https://qrserver.com{encodeURIComponent(argTexto)}`;
        return sock.sendMessage(from, { image: { url }, caption: `📲 *QR CODE GERADO*\n📝 *Conteúdo:* ${argTexto}` }, { quoted: msg });
    }

    if (cmd === 'encurtar') {
        const link = partes.at(0);
        if (!link || !link.startsWith('http')) return reply('Ex: *!encurtar https://exemplo.com*');
        try {
            const r = await fetch(`https://tinyurl.com{encodeURIComponent(link)}`);
            const curto = await r.text();
            return reply(`🔗 *LINK ENCURTADO:*\n\n${curto}`);
        } catch { return reply('Erro ao encurtar o link.'); }
    }

    if (cmd === 'batalha' || cmd === 'batalhar') {
        if (!mentionedJid || mentionedJid.length < 2) return reply('Marca 2 jogadores! Ex: *!batalha @u1 @u2*');
        const [u1, u2] = [mentionedJid.at(0), mentionedJid.at(1)];
        const venc = Math.random() < 0.5 ? u1 : u2;
        return sock.sendMessage(from, { text: `⚔️ *ARENA DE BATALHA!*\n\n🥊 @${limpar(u1)} 🆚 @${limpar(u2)}\n\n🏆 *Vencedor:* @${limpar(venc)}!`, mentions: [u1, u2] }, { quoted: msg });
    }

    if (cmd === 'ngl') {
        const user = partes.at(0);
        const pergunta = partes.slice(1).join(' ');
        if (!user || !pergunta) return reply('Ex: *!ngl usuario Sua mensagem anônima*');
        try {
            const body = new URLSearchParams({ username: user, question: pergunta, deviceId: 'bot-' + Date.now() });
            const res = await fetch('https://ngl.link', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body });
            if (!res.ok) return reply('Usuário NGL não encontrado.');
            return reply(`✅ Mensagem anônima enviada para *${user}* no NGL!`);
        } catch { return reply('Erro ao enviar no NGL.'); }
    }

    if (cmd === 'operadora' || cmd === 'ddd') {
        let num = (partes.at(0) || '').replace(/\D/g, '');
        if (num.startsWith('244')) num = num.slice(3);
        if (num.length < 3) return reply('Ex: *!operadora 923456789*');
        const pref = num.slice(0, 3);
        const unitel = ['921','922','923','924','925','926','927','928','929','930','931','932','933','934','935','936','937','938','939','940','941','942','943','944','945','946','947','948','949'];
        const movicel = ['912','913','914','915','916','917','918','919','991','992','993','994','995','996','997','998'];
        const africell = ['950','951','952','953','954','955','956','957','958','959'];
        let op = 'Desconhecida';
        if (unitel.includes(pref)) op = '🟠 UNITEL';
        else if (movicel.includes(pref)) op = '🔴 MOVICEL';
        else if (africell.includes(pref)) op = '🟣 AFRICELL';
        return reply(`📱 *Prefixo ${pref}:* ${op}`);
    }

    if (cmd === 'wanted' || cmd === 'procurado') {
        return sock.sendMessage(from, { text: `🤠🚨 *PROCURADO:* @${idAlvo}\n💰 *Recompensa:* 50.000 Kz`, mentions: [alvo] }, { quoted: msg });
    }

    if (cmd === 'prisao' || cmd === 'prender') {
        return sock.sendMessage(from, { text: `🚓⛓️ *PRESO(A):* @${idAlvo} por 24h!`, mentions: [alvo] }, { quoted: msg });
    }

    if (cmd === 'fofoca' && from.endsWith('@g.us')) {
        const meta = await sock.groupMetadata(from);
        const [p1, p2] = [...meta.participants].sort(() => 0.5 - Math.random()).slice(0, 2);
        return sock.sendMessage(from, { text: `🚨 *PLANTÃO DE FOFOCA:* @${p1.id.split('@').at(0)} e @${p2.id.split('@').at(0)} têm um segredo!`, mentions: [p1.id, p2.id] }, { quoted: msg });
    }

    if (cmd === 'senha') {
        return reply(`🔐 *Senha Criptográfica:* ${Math.random().toString(36).slice(-10).toUpperCase()}@24`);
    }

    return null;
}

module.exports = { gerenciarSuperCmds, checarAfk };
