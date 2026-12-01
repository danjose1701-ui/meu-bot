const { db, salvarDB } = require('./database');
const salas = new Map();
const velhas = new Map();

const emojisMM = [
    { e: '🔥', n: ['fogo','chama'] }, { e: '⚡', n: ['raio','relampago'] }, { e: '💀', n: ['caveira','cranio'] },
    { e: '🎯', n: ['alvo','dardo'] }, { e: '💣', n: ['bomba'] }, { e: '👑', n: ['coroa'] }, { e: '🐉', n: ['dragao'] },
    { e: '🦁', n: ['leao'] }, { e: '🚀', n: ['foguete'] }, { e: '💎', n: ['diamante','joia'] }, { e: '🎲', n: ['dado'] },
    { e: '🏆', n: ['trofeu','taca'] }, { e: '🐺', n: ['lobo'] }, { e: '🐍', n: ['cobra','serpente'] }, { e: '🦅', n: ['aguia'] },
    { e: '🍎', n: ['maca'] }, { e: '🍌', n: ['banana'] }, { e: '⚽', n: ['bola','futebol'] }, { e: '🔑', n: ['chave'] },
    { e: '👻', n: ['fantasma'] }, { e: '🤖', n: ['robo'] }, { e: '🦈', n: ['tubarao'] }, { e: '🦋', n: ['borboleta'] }
];
const quiz = [
    { p: 'Capital de Angola?\nA) Benguela\nB) Luanda\nC) Huambo', r: 'b' },
    { p: 'Maior planeta do Sistema Solar?\nA) Marte\nB) Júpiter\nC) Terra', r: 'b' },
    { p: 'Moeda oficial de Angola?\nA) Euro\nB) Real\nC) Kwanza', r: 'c' },
    { p: 'Segundos em 1 hora?\nA) 3600\nB) 1800\nC) 600', r: 'a' }
];
const charadas = [
    { p: 'Cai em pé e corre deitado?', r: 'chuva' },
    { p: 'Tem dentes mas não morde?', r: 'pente' },
    { p: 'Quanto mais se tira, maior fica?', r: 'buraco' },
    { p: 'Tem capa mas não lê?', r: 'livro' }
];

const numId = (j) => String(j || '').split('@').at(0).split(':').at(0);
const norm = (t) => String(t || '').toLowerCase().normalize('NFD').split('').filter(c => c.charCodeAt(0) < 768 || c.charCodeAt(0) > 879).join('').trim();
const tabTxt = (b) => `${b} | ${b} | ${b}\n${b} | ${b} | ${b}\n${b} | ${b} | ${b}`;
const winVelha = (b, s) => (b===s&&b===s&&b===s)||(b===s&&b===s&&b===s)||(b===s&&b===s&&b===s)||(b===s&&b===s&&b===s)||(b===s&&b===s&&b===s)||(b===s&&b===s&&b===s)||(b===s&&b===s&&b===s)||(b===s&&b===s&&b===s);

async function enviarRodadaSala(sock, from) {
    const s = salas.get(from);
    if (!s) return;
    clearTimeout(s.timer);
    if (s.tipo === 'matamata') {
        const item = emojisMM[Math.floor(Math.random() * emojisMM.length)];
        s.atual = item; s.atirador = null;
        const vivos = [...s.jogadores.entries()].filter(([, v]) => v > 0);
        const lista = vivos.map(([j, v]) => `➣ @${numId(j)} (${'❤️'.repeat(v)})`).join('\n');
        await sock.sendMessage(from, { text: `⚔️ *RODADA MATA-MATA!*\n\n❓ *QUAL É O NOME DESTE EMOJI?*\n\n👉  ${item.e}  👈\n\n👥 *SOBREVIVENTES:*\n${lista}`, mentions: vivos.map(([j]) => j) });
        return;
    }
    if (s.tipo === 'matematica') {
        const a = Math.floor(Math.random() * 40) + 10, b = Math.floor(Math.random() * 20) + 5;
        s.atual = { p: `Quanto é *${a} + ${b}*?`, r: String(a + b) };
    } else if (s.tipo === 'charada') {
        s.atual = charadas[Math.floor(Math.random() * charadas.length)];
    } else {
        s.atual = quiz[Math.floor(Math.random() * quiz.length)];
    }
    await sock.sendMessage(from, { text: `🎮 *${s.tipo.toUpperCase()} (30s | +10 pts | Meta: 100)*\n\n❓ ${s.atual.p}\n\n_Inscritos: responda com *!resposta sua_resposta*_` }).catch(() => {});
    s.timer = setTimeout(() => { if (salas.has(from) && salas.get(from).fase === 'jogando') enviarRodadaSala(sock, from); }, 30000);
}

async function gerenciarJogos(sock, msg, from, cmd, partes, argTexto, sender, isAdmin, isDono, reply) {
    if (!db.placar) db.placar = {};
    const idUser = numId(sender);

    if (['matamata', 'quiz', 'matematica', 'charada'].includes(cmd)) {
        if (!from.endsWith('@g.us')) return reply(`Use *!${cmd}* dentro de um grupo!`);
        salas.set(from, { tipo: cmd, fase: 'inscricao', jogadores: new Map(), atual: null, atirador: null, timer: null });
        const extra = cmd === 'matamata' ? ' (cada jogador começa com *4 vidas ❤️❤️❤️❤️*)' : ' (acertos valem *+10 pts*, meta *100 pts*)';
        return reply(`🎮🔥 *SALA DE ${cmd.toUpperCase()} ABERTA!* 🔥🎮\n\n📝 Digite *!up* para participar${extra}.\n👑 *ADM/Dono:* digite *!comecar* para iniciar!`);
    }
    if (cmd === 'up') {
        const s = salas.get(from);
        if (!s || s.fase !== 'inscricao') return reply('Nenhuma inscrição aberta! Abra com *!matamata* ou *!quiz*.');
        if (s.jogadores.has(sender)) return reply('Você já está inscrito(a)!');
        s.jogadores.set(sender, 4);
        const lista = [...s.jogadores.keys()].map(j => `➣ @${numId(j)}${s.tipo === 'matamata' ? ' (❤️❤️❤️❤️)' : ''}`).join('\n');
        return sock.sendMessage(from, { text: `✅ @${idUser} entrou no *${s.tipo.toUpperCase()}*!\n\n👥 *INSCRITOS (${s.jogadores.size}):*\n${lista}\n\n_ADM/Dono: digite *!comecar* para iniciar!_`, mentions: [...s.jogadores.keys()] });
    }
    if (cmd === 'comecar') {
        const s = salas.get(from);
        if (!s || s.fase !== 'inscricao') return reply('Abra uma sala primeiro com *!matamata* ou *!quiz*!');
        if (!isAdmin && !isDono) return reply('🛡️ Apenas *Admins* ou *Dono* podem usar *!comecar*!');
        if (s.jogadores.size < 2) return reply('Precisa de pelo menos *2 participantes* (*!up*) para começar!');
        s.fase = 'jogando';
        await enviarRodadaSala(sock, from);
        return true;
    }
    if (cmd === 'matar') {
        const s = salas.get(from);
        if (!s || s.tipo !== 'matamata' || s.fase !== 'jogando') return reply('Nenhum Mata-Mata ativo.');
        if (s.atirador !== sender) return reply('⏳ Acerte o nome do emoji primeiro!');
        const ctx = msg.message?.extendedTextMessage?.contextInfo;
        const alvo = ctx?.mentionedJid?.at(0) || ctx?.participant;
        if (!alvo || !s.jogadores.has(alvo) || s.jogadores.get(alvo) <= 0 || alvo === sender) return reply('Marque um oponente vivo! Ex: *!matar @user*');
        const vidas = s.jogadores.get(alvo) - 1;
        s.jogadores.set(alvo, vidas); s.atirador = null; s.atual = null;
        db.placar[sender] = (db.placar[sender] || 0) + 10; salvarDB();
        const pts = db.placar[sender];
        await sock.sendMessage(from, { text: `💥🔫 @${idUser} atacou @${numId(alvo)} (${vidas > 0 ? '❤️'.repeat(vidas) : 'ELIMINADO 💀'})!\n⭐ @${idUser}: *+10 pts* (Total: *${pts}/100*)`, mentions: [sender, alvo] });
        if (pts >= 100) { salas.delete(from); return sock.sendMessage(from, { text: `🏆 *FIM DE JOGO!* @${idUser} atingiu *100 PONTOS*!`, mentions: [sender] }); }
        const vivos = [...s.jogadores.entries()].filter(([, v]) => v > 0);
        if (vivos.length <= 1) {
            const campJid = vivos.at(0)?.at(0) || sender;
            salas.delete(from);
            return sock.sendMessage(from, { text: `👑 *SOBREVIVENTE VENCEDOR:* @${numId(campJid)}!`, mentions: [campJid] });
        }
        setTimeout(() => enviarRodadaSala(sock, from), 2500);
        return true;
    }
    if (cmd === 'resposta' || cmd === 'r') {
        const s = salas.get(from);
        if (!s || s.tipo === 'matamata' || s.fase !== 'jogando' || !s.atual) return reply('Nenhum Quiz ativo! Use *!quiz* -> *!up* -> *!comecar*.');
        if (!s.jogadores.has(sender)) return reply('⚠️ Você não entrou na partida! Aguarde a próxima sala.');
        if (norm(argTexto) === norm(s.atual.r)) {
            clearTimeout(s.timer); s.atual = null;
            db.placar[sender] = (db.placar[sender] || 0) + 10; salvarDB();
            const pts = db.placar[sender];
            if (pts >= 100) { salas.delete(from); return sock.sendMessage(from, { text: `🏆 *FIM DE JOGO!* @${idUser} venceu com *${pts} pts*!`, mentions: [sender] }); }
            await sock.sendMessage(from, { text: `✅ @${idUser} acertou! *+10 pts* (*${pts}/100*)\n⚡ _Próxima pergunta em 3s..._`, mentions: [sender] });
            setTimeout(() => enviarRodadaSala(sock, from), 3000);
            return true;
        }
        return reply('❌ Resposta errada!');
    }
    if (cmd === 'velha') {
        const ctx = msg.message?.extendedTextMessage?.contextInfo, adv = ctx?.mentionedJid?.at(0) || ctx?.participant;
        if (!adv || adv === sender) return reply('Ex: *!velha @amigo*');
        const tab = ['1️⃣','2️⃣','3️⃣','4️⃣','5️⃣','6️⃣','7️⃣','8️⃣','9️⃣'];
        velhas.set(from, { p1: sender, p2: adv, vez: sender, tab });
        return sock.sendMessage(from, { text: `⭕❌ *VELHA*\n\n${tabTxt(tab)}\n\n👉 Vez: @${idUser} (*!jogar 5*)`, mentions: [sender, adv] });
    }
    if (cmd === 'jogar') {
        const v = velhas.get(from);
        if (!v || sender !== v.vez) return reply('Aguarde sua vez ou use *!velha @amigo*.');
        const pos = parseInt(argTexto, 10) - 1;
        if (isNaN(pos) || pos < 0 || pos > 8 || v.tab[pos] === '❌' || v.tab[pos] === '⭕') return reply('Escolha livre de 1 a 9!');
        const s = sender === v.p1 ? '❌' : '⭕'; v.tab[pos] = s;
        if (winVelha(v.tab, s)) { velhas.delete(from); db.placar[sender] = (db.placar[sender] || 0) + 10; salvarDB(); return sock.sendMessage(from, { text: `🎉 *VITÓRIA!* @${idUser} (*+10 pts*)\n\n${tabTxt(v.tab)}`, mentions: [sender] }); }
        if (!v.tab.some(c => c !== '❌' && c !== '⭕')) { velhas.delete(from); return reply(`🤝 *EMPATE!*\n\n${tabTxt(v.tab)}`); }
        v.vez = sender === v.p1 ? v.p2 : v.p1;
        return sock.sendMessage(from, { text: `⭕❌ *VELHA*\n\n${tabTxt(v.tab)}\n\n👉 Vez: @${numId(v.vez)}`, mentions: [v.vez] });
    }
    if (cmd === 'rank') { const l = Object.entries(db.placar).sort((a, b) => b - a).slice(0, 10); return l.length ? sock.sendMessage(from, { text: `🏆 *RANKING*\n\n${l.map(([j, p], i) => `${i + 1}º ➣ @${numId(j)} — *${p} pts*`).join('\n')}`, mentions: l.map(x => x.at(0)) }) : reply('📊 Ranking vazio!'); }
    if (cmd === 'parar') { if (!isAdmin && !isDono) return reply('🛡️ Apenas Admins ou Dono.'); if (salas.has(from)) { clearTimeout(salas.get(from).timer); salas.delete(from); } velhas.delete(from); return reply('🛑 Jogo encerrado!'); }
    if (cmd === 'dado') return reply(`🎲 Dado: *${Math.floor(Math.random() * 6) + 1}*`);
    }
function checarEmojiMataMata(sock, msg, from, sender) {
    const s = salas.get(from);
    if (!s || s.tipo !== 'matamata' || s.fase !== 'jogando' || !s.atual || s.atirador || !s.jogadores.has(sender) || s.jogadores.get(sender) <= 0) return false;
    const m = msg.message?.ephemeralMessage?.message || msg.message || {};
    const palpite = norm(m.conversation || m.extendedTextMessage?.text || '');
    if (palpite && s.atual.n.includes(palpite)) {
        const nomeCerto = s.atual.n.at(0);
        s.atirador = sender; s.atual = null;
        sock.sendMessage(from, { text: `⚡🎯 @${numId(sender)} *ACERTOU (${nomeCerto.toUpperCase()}) PRIMEIRO!*\n\n🔫 Digite *!matar @user* para descontar 1 vida!`, mentions: [sender] }).catch(() => {});
        return true;
    }
    return false;
}

module.exports = { gerenciarJogos, checarEmojiMataMata };


