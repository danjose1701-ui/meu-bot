const { db, salvarDB } = require('./database');
const torneios = new Map();
const velhas = new Map();

const quiz = [
    { p: 'Capital de Angola?\nA) Benguela\nB) Luanda\nC) Huambo\nD) Lobito', r: 'b' },
    { p: 'Maior planeta do Sistema Solar?\nA) Marte\nB) Terra\nC) Júpiter\nD) Saturno', r: 'c' },
    { p: 'Segundos em 1 hora?\nA) 3600\nB) 1800\nC) 600\nD) 7200', r: 'a' },
    { p: 'Moeda oficial de Angola?\nA) Euro\nB) Metical\nC) Real\nD) Kwanza', r: 'd' }
];
const charadas = [
    { p: 'Cai em pé e corre deitado?', r: 'chuva' },
    { p: 'Tem dentes mas não morde?', r: 'pente' },
    { p: 'Quanto mais se tira, maior fica?', r: 'buraco' },
    { p: 'Tem capa mas não lê?', r: 'livro' }
];

const tabTxt = (b) => `${b} | ${b} | ${b}\n${b} | ${b} | ${b}\n${b} | ${b} | ${b}`;
const winVelha = (b, s) => (b===s&&b===s&&b===s)||(b===s&&b===s&&b===s)||(b===s&&b===s&&b===s)||(b===s&&b===s&&b===s)||(b===s&&b===s&&b===s)||(b===s&&b===s&&b===s)||(b===s&&b===s&&b===s)||(b===s&&b===s&&b===s);

async function novaRodada(sock, from) {
    const t = torneios.get(from);
    if (!t) return;
    clearTimeout(t.timer);
    if (t.tipo === 'matematica') {
        const a = Math.floor(Math.random() * 40) + 10, b = Math.floor(Math.random() * 20) + 5;
        t.atual = { p: `Quanto é *${a} + ${b}*?`, r: String(a + b) };
    } else if (t.tipo === 'charada') {
        t.atual = charadas[Math.floor(Math.random() * charadas.length)];
    } else {
        t.atual = quiz[Math.floor(Math.random() * quiz.length)];
    }
    await sock.sendMessage(from, { text: `🎮 *${t.tipo.toUpperCase()} (30s | +10 pts | Meta: 100)*\n\n❓ ${t.atual.p}\n\n_Use !resposta sua_resposta_` }).catch(() => {});
    t.timer = setTimeout(() => { if (torneios.has(from)) novaRodada(sock, from); }, 30000);
}

async function gerenciarJogos(sock, msg, from, cmd, partes, argTexto, sender, isAdmin, isDono, reply) {
    if (!db.placar) db.placar = {};
    const idUser = String(sender || '').split('@').at(0);

    if (['quiz', 'matematica', 'charada', 'adivinha'].includes(cmd)) {
        torneios.set(from, { tipo: cmd, atual: null, timer: null });
        await novaRodada(sock, from);
        return true;
    }
    if (cmd === 'resposta' || cmd === 'r') {
        const t = torneios.get(from);
        if (!t || !t.atual) return reply('Inicie com *!quiz*, *!matematica* ou *!charada*.');
        if (String(argTexto || '').trim().toLowerCase() === t.atual.r) {
            clearTimeout(t.timer);
            db.placar[sender] = (db.placar[sender] || 0) + 10; salvarDB();
            const pts = db.placar[sender];
            if (pts >= 100) { torneios.delete(from); return sock.sendMessage(from, { text: `🏆 *FIM DE JOGO!* @${idUser} venceu com *${pts} pts*!`, mentions: [sender] }); }
            await sock.sendMessage(from, { text: `✅ @${idUser} acertou! *+10 pts* (Total: *${pts}/100*)\n⚡ _Próxima em 3s..._`, mentions: [sender] }, { quoted: msg });
            setTimeout(() => novaRodada(sock, from), 3000);
            return true;
        }
        return reply('❌ Resposta errada!');
    }
    if (cmd === 'matamata') {
        if (!from.endsWith('@g.us')) return reply('Use dentro de um grupo!');
        const meta = await sock.groupMetadata(from);
        const vivos = meta.participants.map(u => u.id).sort(() => 0.5 - Math.random()).slice(0, 8);
        let txt = `⚔️🔥 *ARENA MATA-MATA* 🔥⚔️\n\n`;
        while (vivos.length > 1) {
            const p1 = vivos.shift(), p2 = vivos.shift();
            const venc = Math.random() < 0.5 ? p1 : p2, elim = venc === p1 ? p2 : p1;
            txt += `💥 @${p1.split('@').at(0)} 🆚 @${p2.split('@').at(0)} ➔ 💀 @${elim.split('@').at(0)} caiu!\n`;
            vivos.push(venc);
        }
        const camp = vivos.at(0);
        db.placar[camp] = (db.placar[camp] || 0) + 10; salvarDB();
        txt += `\n👑 *VENCEDOR:* @${camp.split('@').at(0)} (*+10 pts* | Total: *${db.placar[camp]}/100*)`;
        return sock.sendMessage(from, { text: txt, mentions: meta.participants.map(u => u.id) }, { quoted: msg });
    }
    if (cmd === 'velha') {
        const ctx = msg.message?.extendedTextMessage?.contextInfo;
        const adv = ctx?.mentionedJid?.at(0) || ctx?.participant;
        if (!adv || adv === sender) return reply('Marque um amigo! Ex: *!velha @amigo*');
        const tab = ['1️⃣','2️⃣','3️⃣','4️⃣','5️⃣','6️⃣','7️⃣','8️⃣','9️⃣'];
        velhas.set(from, { p1: sender, p2: adv, vez: sender, tab });
        return sock.sendMessage(from, { text: `⭕❌ *JOGO DA VELHA*\n❌ @${idUser} 🆚 ⭕ @${adv.split('@').at(0)}\n\n${tabTxt(tab)}\n\n👉 *Vez de:* @${idUser} (*!jogar 5*)`, mentions: [sender, adv] }, { quoted: msg });
    }
    if (cmd === 'jogar') {
        const v = velhas.get(from);
        if (!v) return reply('Comece com *!velha @amigo*');
        if (sender !== v.vez) return reply('⏳ Não é sua vez!');
        const pos = parseInt(argTexto, 10) - 1;
        if (isNaN(pos) || pos < 0 || pos > 8 || v.tab[pos] === '❌' || v.tab[pos] === '⭕') return reply('Escolha livre de *1 a 9*! Ex: *!jogar 5*');
        const s = sender === v.p1 ? '❌' : '⭕'; v.tab[pos] = s;
        if (winVelha(v.tab, s)) { velhas.delete(from); db.placar[sender] = (db.placar[sender] || 0) + 10; salvarDB(); return sock.sendMessage(from, { text: `🎉 *VITÓRIA!* @${idUser} (*+10 pts*)\n\n${tabTxt(v.tab)}`, mentions: [sender] }, { quoted: msg }); }
        if (!v.tab.some(c => c !== '❌' && c !== '⭕')) { velhas.delete(from); return reply(`🤝 *EMPATE!*\n\n${tabTxt(v.tab)}`); }
        v.vez = sender === v.p1 ? v.p2 : v.p1;
        return sock.sendMessage(from, { text: `⭕❌ *JOGO DA VELHA*\n\n${tabTxt(v.tab)}\n\n👉 *Vez de:* @${v.vez.split('@').at(0)}`, mentions: [v.vez] }, { quoted: msg });
    }
    if (cmd === 'rank') {
        const l = Object.entries(db.placar).sort((a, b) => b - a).slice(0, 10);
        if (!l.length) return reply('📊 Ranking vazio!');
        return sock.sendMessage(from, { text: `🏆 *RANKING*\n\n${l.map(([j, p], i) => `${i + 1}º ➣ @${j.split('@').at(0)} — *${p} pts*`).join('\n')}`, mentions: l.map(x => x.at(0)) }, { quoted: msg });
    }
    if (cmd === 'parar') { if (!isAdmin && !isDono) return reply('🛡️ Apenas Admins ou Dono.'); if (torneios.has(from)) { clearTimeout(torneios.get(from).timer); torneios.delete(from); } velhas.delete(from); return reply('🛑 Jogo encerrado!'); }
    if (cmd === 'dado') return reply(`🎲 Dado: *${Math.floor(Math.random() * 6) + 1}*`);
    if (cmd === 'moeda') return reply(`🪙 Moeda: *${Math.random() < 0.5 ? 'CARA' : 'COROA'}*`);
    return null;
}

module.exports = { gerenciarJogos };
