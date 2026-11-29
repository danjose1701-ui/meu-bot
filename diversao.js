const { configBot } = require('./config');
const { db, salvarDB } = require('./database');

const limpar = (j) => (j || '').split('@').at(0).split(':').at(0).replace(/\D/g, '');
const pedidosCasamento = new Map();

async function gerenciarDiversao(sock, msg, from, cmd, partes, argTexto, sender, mentionedJid, reply) {
    const p = configBot.prefixo;
    const id = limpar(sender);

    if (cmd === 'fakemsg' || cmd === 'fake') {
        const alvo = mentionedJid.at(0);
        const textoFalso = argTexto.replace(/@\d+/g, '').trim();
        if (!alvo || !textoFalso) return reply(`⚠️ Ex: *${p}fakemsg @user Eu amo o Bot do Utilizador!*`);

        const fakeQuoted = {
            key: { remoteJid: from, fromMe: false, id: 'FAKE' + Date.now(), participant: alvo },
            message: { conversation: textoFalso }
        };
        return sock.sendMessage(from, {
            text: `👀 Olha só o que @${limpar(alvo)} disse...`,
            mentions: [alvo]
        }, { quoted: fakeQuoted });
    }

    if (cmd === 'casar') {
        if (!db.casamentos) db.casamentos = {};
        const alvo = mentionedJid.at(0);
        const idAlvo = limpar(alvo);
        if (!idAlvo || idAlvo === id) return reply(`⚠️ Marca quem você quer pedir em casamento! Ex: *${p}casar @user*`);
        if (db.casamentos[id]) return reply(`💍 Você já é casado(a) com @${db.casamentos[id]}!`);
        if (db.casamentos[idAlvo]) return reply(`💔 Essa pessoa já é casada com @${db.casamentos[idAlvo]}!`);

        pedidosCasamento.set(idAlvo, id);
        return sock.sendMessage(from, {
            text: `💍✨ *PEDIDO DE CASAMENTO!* ✨💍\n\n@${id} pediu @${idAlvo} em casamento!\n\n👉 @${idAlvo}, digite *${p}aceitarcasamento* para aceitar!`,
            mentions: [sender, alvo]
        }, { quoted: msg });
    }

    if (cmd === 'aceitarcasamento') {
        if (!db.casamentos) db.casamentos = {};
        const noivoId = pedidosCasamento.get(id);
        if (!noivoId) return reply('⚠️ Você não tem nenhum pedido de casamento pendente.');
        pedidosCasamento.delete(id);

        db.casamentos[id] = noivoId;
        db.casamentos[noivoId] = id;
        salvarDB();
        return sock.sendMessage(from, {
            text: `💒🥂 *RECÉM-CASADOS!* 🥂💒\n\nParabéns @${noivoId} e @${id}! Agora estão oficialmente casados no bot! ❤️`,
            mentions: [noivoId + '@s.whatsapp.net', sender]
        }, { quoted: msg });
    }

    if (cmd === 'divorciar') {
        if (!db.casamentos || !db.casamentos[id]) return reply('⚠️ Você não está casado(a) com ninguém.');
        const ex = db.casamentos[id];
        delete db.casamentos[id];
        delete db.casamentos[ex];
        salvarDB();
        return sock.sendMessage(from, {
            text: `💔📜 *DIVÓRCIO ASSINADO!*\n@${id} e @${ex} agora estão solteiros novamente!`,
            mentions: [sender, ex + '@s.whatsapp.net']
        }, { quoted: msg });
    }

    if (cmd === 'ship') {
        if (!mentionedJid || mentionedJid.length < 2) return reply(`⚠️ Marca 2 pessoas! Ex: *${p}ship @user1 @user2*`);
        const u1 = mentionedJid.at(0);
        const u2 = mentionedJid.at(1);
        const pct = Math.floor(Math.random() * 101);
        const cheios = Math.round(pct / 10);
        const barra = '❤️'.repeat(cheios) + '🖤'.repeat(10 - cheios);
        const frase = pct >= 80 ? '🔥 Alma gêmea! Já podem casar!' : pct >= 50 ? '😍 Tem muita química!' : '😅 Melhor ficarem só na amizade...';

        const caption = `💘 *MEDIDOR DE AMOR* 💘\n\n👤 @${limpar(u1)} + 👤 @${limpar(u2)}\n\n${barra} *${pct}%*\n💬 ${frase}`;
        try {
            const ppUrl = await sock.profilePictureUrl(u1, 'image');
            if (ppUrl) return sock.sendMessage(from, { image: { url: ppUrl }, caption, mentions: [u1, u2] }, { quoted: msg });
        } catch {}
        return sock.sendMessage(from, { text: caption, mentions: [u1, u2] }, { quoted: msg });
    }

    return null;
}

module.exports = { gerenciarDiversao };
