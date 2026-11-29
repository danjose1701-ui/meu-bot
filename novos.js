const { configBot } = require('./config');
const { db, salvarDB } = require('./database');

const limpar = (j) => (j || '').split('@').at(0).split(':').at(0).replace(/\D/g, '');
const cooldownTrabalho = new Map();

const cantadas = [
    'Você não é GPS, mas me deixou completamente sem rumo! 🧭❤️',
    'Se beleza desse cadeia, você pegava prisão perpétua! 🚓😍',
    'Você tem um mapa? Porque me perdi no brilho dos seus olhos! ✨',
    'Aposto um beijo que você me dá um fora... Topa? 😏💋',
    'Não sou eletricista, mas posso iluminar a sua vida! 💡❤️'
];

const empregos = ['Motorista de Táxi Azul e Branco 🚐', 'Programador de Bots 💻', 'DJ de Kuduro 🎧', 'Comerciante no Roque Santeiro 🛒', 'Engenheiro de Petróleo 🛢️'];

function gerenciarNovos(sock, msg, from, cmd, sender, mentionedJid, ctx, reply) {
    const p = configBot.prefixo;
    const id = limpar(sender);
    const alvo = mentionedJid.at(0) || ctx?.participant;
    const idAlvo = limpar(alvo);

    if (cmd === 'trabalhar') {
        if (!db.saldos[id]) db.saldos[id] = 100;
        const agora = Date.now();
        const ultimo = cooldownTrabalho.get(id) || 0;
        if (agora - ultimo < 3600000) {
            const mins = Math.ceil((3600000 - (agora - ultimo)) / 60000);
            return reply(`⏳ Você já trabalhou! Descanse por *${mins} minuto(s)* antes do próximo turno.`);
        }
        cooldownTrabalho.set(id, agora);
        const ganho = Math.floor(Math.random() * 251) + 150;
        const job = empregos.at(Math.floor(Math.random() * empregos.length));
        db.saldos[id] += ganho;
        salvarDB();
        return reply(`💼 *TURNO CONCLUÍDO!*\nVocê trabalhou como *${job}* e ganhou *+${ganho} Kz*!\n💰 *Saldo atual:* ${db.saldos[id]} Kz`);
    }

    if (cmd === 'cantada') {
        if (!alvo) return reply(`⚠️ Marca alguém! Ex: *${p}cantada @user*`);
        const frase = cantadas.at(Math.floor(Math.random() * cantadas.length));
        return sock.sendMessage(from, { text: `💘 *CANTADA PARA @${idAlvo}:*\n\n_"${frase}"_`, mentions: [alvo] }, { quoted: msg });
    }

    if (cmd === 'gado') {
        const alvoFinal = alvo || sender;
        const pct = Math.floor(Math.random() * 101);
        const barra = '🐂'.repeat(Math.round(pct / 10)) + '⬜'.repeat(10 - Math.round(pct / 10));
        return sock.sendMessage(from, {
            text: `🐂 *MEDIDOR DE GADO* 🐂\n\n👤 @${limpar(alvoFinal)} é *${pct}%* gado!\n${barra}`,
            mentions: [alvoFinal]
        }, { quoted: msg });
    }

    if (cmd === 'beijar') {
        if (!alvo) return reply(`⚠️ Marca alguém! Ex: *${p}beijar @user*`);
        return sock.sendMessage(from, { text: `💋 @${id} deu um beijão apaixonado em @${idAlvo}! 😍🔥`, mentions: [sender, alvo] }, { quoted: msg });
    }

    if (cmd === 'tapa') {
        if (!alvo) return reply(`⚠️ Marca alguém! Ex: *${p}tapa @user*`);
        return sock.sendMessage(from, { text: `👋💥 @${id} deu um tapão na cara de @${idAlvo}! 😱`, mentions: [sender, alvo] }, { quoted: msg });
    }

    if (cmd === 'limparchat') {
        const vazio = '🧹 *Chat limpo pelo administrador!*\n' + '\n'.repeat(65) + '✨ *Tela limpa!*';
        return sock.sendMessage(from, { text: vazio });
    }

    return null;
}

module.exports = { gerenciarNovos };
