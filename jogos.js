const { db, salvarDB } = require('./database');
const torneios = new Map();

const perguntas = [
    { p: 'Capital de Angola?\nA) Benguela\nB) Luanda\nC) Huambo\nD) Lobito', r: 'b' },
    { p: 'Maior planeta do Sistema Solar?\nA) Marte\nB) Terra\nC) Júpiter\nD) Saturno', r: 'c' },
    { p: 'Segundos em 1 hora?\nA) 3600\nB) 1800\nC) 600\nD) 7200', r: 'a' },
    { p: 'Moeda oficial de Angola?\nA) Euro\nB) Metical\nC) Real\nD) Kwanza', r: 'd' },
    { p: 'Lados de um hexágono?\nA) 5\nB) 6\nC) 7\nD) 8', r: 'b' }
];

async function novaRodada(sock, from) {
    const t = torneios.get(from);
    if (!t) return;
    clearTimeout(t.timer);
    t.atual = perguntas[Math.floor(Math.random() * perguntas.length)];
    await sock.sendMessage(from, { text: `🎮 *QUIZ (30s | +10 pts | Meta: 100)*\n\n❓ ${t.atual.p}\n\n_Responda com !resposta a/b/c/d_` }).catch(() => {});
    t.timer = setTimeout(() => { if (torneios.has(from)) novaRodada(sock, from); }, 30000);
}

async function gerenciarJogos(sock, msg, from, cmd, partes, argTexto, sender, isAdmin, isDono, reply) {
    if (!db.placar) db.placar = {};
    const idUser = String(sender || '').split('@').at(0);
    if (cmd === 'quiz') {
        torneios.set(from, { atual: null, timer: null });
        await novaRodada(sock, from);
        return true;
    }
    if (cmd === 'resposta' || cmd === 'r') {
        const t = torneios.get(from);
        if (!t || !t.atual) return reply('Use *!quiz* para começar.');
        if (String(argTexto || '').trim().toLowerCase() === t.atual.r) {
            clearTimeout(t.timer);
            db.placar[sender] = (db.placar[sender] || 0) + 10;
            salvarDB();
            const pts = db.placar[sender];
            if (pts >= 100) {
                torneios.delete(from);
                return sock.sendMessage(from, { text: `🏆 *FIM DE JOGO!* @${idUser} venceu com *${pts} pontos*!`, mentions: [sender] });
            }
            await sock.sendMessage(from, { text: `✅ @${idUser} acertou! *+10 pts* (Total: *${pts}/100*)\n⚡ _Próxima pergunta em 3s..._`, mentions: [sender] }, { quoted: msg });
            setTimeout(() => novaRodada(sock, from), 3000);
            return true;
        }
        return reply('❌ Resposta errada!');
    }
    if (cmd === 'parar') {
        if (!isAdmin && !isDono) return reply('🛡️ Apenas Admins ou Dono.');
        if (torneios.has(from)) { clearTimeout(torneios.get(from).timer); torneios.delete(from); }
        return reply('🛑 Jogo encerrado!');
    }
    if (cmd === 'dado') return reply(`🎲 Dado: *${Math.floor(Math.random() * 6) + 1}*`);
    if (cmd === 'moeda') return reply(`🪙 Moeda: *${Math.random() < 0.5 ? 'CARA' : 'COROA'}*`);
    return null;
}

module.exports = { gerenciarJogos };
