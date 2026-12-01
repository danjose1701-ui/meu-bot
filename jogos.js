const { db, salvarDB } = require('./database');
const { emojisMM, bancoQuiz, charadas } = require('./banco_jogos');
const salas = new Map(), velhas = new Map();

const numId = (j) => String(j || '').split('@').at(0).split(':').at(0);
const norm = (t) => String(t || '').toLowerCase().normalize('NFD').split('').filter(c => c.charCodeAt(0) < 768 || c.charCodeAt(0) > 879).join('').trim();
const tabTxt = (b) => `${b.at(0)} | ${b.at(1)} | ${b.at(2)}\n${b.at(3)} | ${b.at(4)} | ${b.at(5)}\n${b.at(6)} | ${b.at(7)} | ${b.at(8)}`;
const winVelha = (b, s) => (b.at(0)===s&&b.at(1)===s&&b.at(2)===s)||(b.at(3)===s&&b.at(4)===s&&b.at(5)===s)||(b.at(6)===s&&b.at(7)===s&&b.at(8)===s)||(b.at(0)===s&&b.at(3)===s&&b.at(6)===s)||(b.at(1)===s&&b.at(4)===s&&b.at(7)===s)||(b.at(2)===s&&b.at(5)===s&&b.at(8)===s)||(b.at(0)===s&&b.at(4)===s&&b.at(8)===s)||(b.at(2)===s&&b.at(4)===s&&b.at(6)===s);

function montarPergunta(s) {
    if (s.usadas.length >= bancoQuiz.length) s.usadas = [];
    let i; do { i = Math.floor(Math.random() * bancoQuiz.length); } while (s.usadas.includes(i));
    s.usadas.push(i);
    const q = bancoQuiz[i], certa = q.op[q.c], emb = [...q.op].sort(() => Math.random() - 0.5), L = ['a','b','c','d'];
    return { p: `${q.p}\n\nA) ${emb.at(0)}\nB) ${emb.at(1)}\nC) ${emb.at(2)}\nD) ${emb.at(3)}`, r: L[emb.indexOf(certa)], rT: norm(certa) };
}

async function enviarRodada(sock, from) {
    const s = salas.get(from); if (!s) return; clearTimeout(s.timer);
    if (s.tipo === 'matamata') {
        if (s.usadas.length >= emojisMM.length) s.usadas = [];
        let i; do { i = Math.floor(Math.random() * emojisMM.length); } while (s.usadas.includes(i));
        s.usadas.push(i); const it = emojisMM[i]; s.atual = it; s.atirador = null;
        const vivos = [...s.jogadores.entries()].filter(([, v]) => v > 0);
        return sock.sendMessage(from, { text: `⚔️ *MATA-MATA!*\n\n❓ *NOME DO EMOJI:* 👉 ${it.e} 👈\n_Responda: *!resposta nome*_\n\n${vivos.map(([j, v]) => `➣ @${numId(j)} (${'❤️'.repeat(v)})`).join('\n')}`, mentions: vivos.map(x => x.at(0)) });
    }
    if (s.tipo === 'matematica') { const a = Math.floor(Math.random()*50)+10, b = Math.floor(Math.random()*30)+5, c = a+b, op = [c,c+4,c-3,c+9].sort(()=>Math.random()-0.5), L=['a','b','c','d']; s.atual = { p: `Quanto é *${a} + ${b}*?\n\nA) ${op.at(0)}\nB) ${op.at(1)}\nC) ${op.at(2)}\nD) ${op.at(3)}`, r: L[op.indexOf(c)], rT: String(c) }; }
    else if (s.tipo === 'charada') { const ch = charadas[Math.floor(Math.random()*charadas.length)]; s.atual = { p: ch.p, r: norm(ch.r), rT: norm(ch.r) }; }
    else s.atual = montarPergunta(s);
    await sock.sendMessage(from, { text: `🎮 *${s.tipo.toUpperCase()} (30s | Meta: 100)*\n\n❓ ${s.atual.p}\n\n_Use: *!resposta letra_ou_texto*_` }).catch(() => {});
    s.timer = setTimeout(() => { if (salas.has(from) && salas.get(from).fase === 'jogando') enviarRodada(sock, from); }, 30000);
}

async function gerenciarJogos(sock, msg, from, cmd, partes, argTexto, sender, isAdmin, isDono, reply) {
    if (!db.placar) db.placar = {}; const idU = numId(sender);
    if (['matamata','quiz','matematica','charada'].includes(cmd)) { if (!from.endsWith('@g.us')) return reply('Use num grupo!'); salas.set(from, { tipo: cmd, fase: 'inscricao', jogadores: new Map(), atual: null, atirador: null, timer: null, usadas: [] }); return reply(`🎮 *SALA ${cmd.toUpperCase()} ABERTA!*\n📝 Digite *!up* para entrar.\n👑 *ADM/Dono:* digite *!comecar*!`); }
    if (cmd === 'up') { const s = salas.get(from); if (!s || s.fase !== 'inscricao') return reply('Nenhuma sala aberta!'); if (s.jogadores.has(sender)) return reply('Já entrou!'); s.jogadores.set(sender, 4); return sock.sendMessage(from, { text: `✅ @${idU} entrou! (${s.jogadores.size} inscritos)\n_ADM/Dono: *!comecar*_`, mentions: [sender] }); }
    if (cmd === 'comecar') { const s = salas.get(from); if (!s || s.fase !== 'inscricao') return reply('Abra uma sala primeiro!'); if (!isAdmin && !isDono) return reply('🛡️ Apenas Admins ou Dono!'); if (s.jogadores.size < 2) return reply('Mínimo 2 jogadores (*!up*)!'); s.fase = 'jogando'; await enviarRodada(sock, from); return true; }
    if (cmd === 'resposta' || cmd === 'r') {
        const s = salas.get(from); if (!s || s.fase !== 'jogando' || !s.atual) return reply('Nenhum jogo rodando!'); if (!s.jogadores.has(sender)) return reply('⚠️ Você não entrou na sala!');
        const p = norm(argTexto); if (!p) return reply('Ex: *!resposta a* ou *!resposta fogo*');
        if (s.tipo === 'matamata') { if (s.atirador || s.jogadores.get(sender) <= 0) return reply('⏳ Aguarde!'); if (s.atual.n.includes(p)) { s.atirador = sender; s.atual = null; return sock.sendMessage(from, { text: `⚡ @${idU} *ACERTOU!* Use *!matar @user*!`, mentions: [sender] }); } return reply('❌ Errado!'); }
        if (p === s.atual.r || p === s.atual.rT) { clearTimeout(s.timer); s.atual = null; db.placar[sender] = (db.placar[sender]||0)+10; salvarDB(); const pts = db.placar[sender]; if (pts >= 100) { salas.delete(from); return sock.sendMessage(from, { text: `🏆 @${idU} VENCEU COM *${pts} PTS*!`, mentions: [sender] }); } await sock.sendMessage(from, { text: `✅ @${idU} acertou! *+10 pts* (*${pts}/100*)`, mentions: [sender] }); setTimeout(() => enviarRodada(sock, from), 3000); return true; }
        return reply('❌ Resposta errada!');
    }
    if (cmd === 'matar') {
        const s = salas.get(from); if (!s || s.tipo !== 'matamata' || s.atirador !== sender) return reply('⏳ Acerte o emoji com *!resposta* primeiro!');
        const ctx = msg.message?.extendedTextMessage?.contextInfo, alvo = ctx?.mentionedJid?.at(0) || ctx?.participant;
        if (!alvo || !s.jogadores.has(alvo) || s.jogadores.get(alvo) <= 0 || alvo === sender) return reply('Marque um oponente vivo!');
        const v = s.jogadores.get(alvo) - 1; s.jogadores.set(alvo, v); s.atirador = null; db.placar[sender] = (db.placar[sender]||0)+10; salvarDB(); const pts = db.placar[sender];
        await sock.sendMessage(from, { text: `💥 @${idU} atacou @${numId(alvo)} (${v>0?'❤️'.repeat(v):'ELIMINADO 💀'})! *+10 pts* (*${pts}/100*)`, mentions: [sender, alvo] });
        if (pts >= 100) { salas.delete(from); return sock.sendMessage(from, { text: `🏆 @${idU} atingiu *100 PTS*!`, mentions: [sender] }); }
        const vivos = [...s.jogadores.entries()].filter(([, x]) => x > 0);
        if (vivos.length <= 1) { const c = vivos.at(0)?.at(0) || sender; salas.delete(from); return sock.sendMessage(from, { text: `👑 *VENCEDOR:* @${numId(c)}!`, mentions: [c] }); }
        setTimeout(() => enviarRodada(sock, from), 2500); return true;
    }
    if (cmd === 'velha') { const ctx = msg.message?.extendedTextMessage?.contextInfo, adv = ctx?.mentionedJid?.at(0) || ctx?.participant; if (!adv || adv === sender) return reply('Ex: *!velha @amigo*'); const tab = ['1️⃣','2️⃣','3️⃣','4️⃣','5️⃣','6️⃣','7️⃣','8️⃣','9️⃣']; velhas.set(from, { p1: sender, p2: adv, vez: sender, tab }); return sock.sendMessage(from, { text: `⭕❌ *VELHA*\n\n${tabTxt(tab)}\n\n👉 Vez: @${idU} (*!jogar 5*)`, mentions: [sender, adv] }); }
    if (cmd === 'jogar') { const v = velhas.get(from); if (!v || sender !== v.vez) return reply('Aguarde sua vez!'); const pos = parseInt(argTexto, 10) - 1; if (isNaN(pos) || pos < 0 || pos > 8 || v.tab[pos] === '❌' || v.tab[pos] === '⭕') return reply('1 a 9 livre!'); const s = sender === v.p1 ? '❌' : '⭕'; v.tab[pos] = s; if (winVelha(v.tab, s)) { velhas.delete(from); db.placar[sender] = (db.placar[sender]||0)+10; salvarDB(); return sock.sendMessage(from, { text: `🎉 @${idU} VENCEU (*+10 pts*)!\n\n${tabTxt(v.tab)}`, mentions: [sender] }); } if (!v.tab.some(c => c !== '❌' && c !== '⭕')) { velhas.delete(from); return reply(`🤝 EMPATE!\n\n${tabTxt(v.tab)}`); } v.vez = sender === v.p1 ? v.p2 : v.p1; return sock.sendMessage(from, { text: `⭕❌ *VELHA*\n\n${tabTxt(v.tab)}\n\n👉 Vez: @${numId(v.vez)}`, mentions: [v.vez] }); }
    if (cmd === 'rank') { const l = Object.entries(db.placar).sort((a, b) => b.at(1) - a.at(1)).slice(0, 10); return l.length ? sock.sendMessage(from, { text: `🏆 *RANKING*\n\n${l.map(([j, p], i) => `${i+1}º ➣ @${numId(j)} — *${p} pts*`).join('\n')}`, mentions: l.map(x => x.at(0)) }) : reply('📊 Ranking vazio!'); }
    if (cmd === 'parar') { if (!isAdmin && !isDono) return reply('🛡️ Apenas Admins ou Dono.'); if (salas.has(from)) { clearTimeout(salas.get(from).timer); salas.delete(from); } velhas.delete(from); return reply('🛑 Encerrado!'); }
    if (cmd === 'dado') return reply(`🎲 Dado: *${Math.floor(Math.random()*6)+1}*`);
    if (cmd === 'moeda') return reply(`🪙 Moeda: *${Math.random()<0.5?'CARA':'COROA'}*`);
    return null;
}

module.exports = { gerenciarJogos };
