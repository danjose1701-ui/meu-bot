const { db, salvarDB } = require('./database');
const torneios = new Map();
const velhas = new Map();
const salasMM = new Map();

const emojisMM = [
    { e: '🔥', n: ['fogo','chama'] }, { e: '⚡', n: ['raio','relampago'] }, { e: '💀', n: ['caveira','cranio'] },
    { e: '🎯', n: ['alvo','dardo'] }, { e: '💣', n: ['bomba'] }, { e: '👑', n: ['coroa'] }, { e: '🐉', n: ['dragao'] },
    { e: '🦁', n: ['leao'] }, { e: '🚀', n: ['foguete'] }, { e: '💎', n: ['diamante','joia'] }, { e: '🎲', n: ['dado'] },
    { e: '🏆', n: ['trofeu','taca'] }, { e: '🐺', n: ['lobo'] }, { e: '🐍', n: ['cobra','serpente'] }, { e: '🦅', n: ['aguia'] },
    { e: '🍎', n: ['maca'] }, { e: '🍌', n: ['banana'] }, { e: '⚽', n: ['bola','futebol'] }, { e: '🔑', n: ['chave'] },
    { e: '👻', n: ['fantasma'] }, { e: '🤖', n: ['robo'] }, { e: '🦈', n: ['tubarao'] }, { e: '🦋', n: ['borboleta'] }
];

const quiz = [{ p: 'Capital de Angola?\nA) Benguela B) Luanda C) Huambo', r: 'b' }, { p: 'Maior planeta?\nA) Marte B) Júpiter C) Terra', r: 'b' }, { p: 'Moeda de Angola?\nA) Euro B) Real C) Kwanza', r: 'c' }];
const charadas = [{ p: 'Cai em pé e corre deitado?', r: 'chuva' }, { p: 'Tem dentes mas não morde?', r: 'pente' }, { p: 'Quanto mais se tira, maior fica?', r: 'buraco' }];

const numId = (j) => String(j || '').split('@').at(0).split(':').at(0);
const norm = (t) => String(t || '').toLowerCase().normalize('NFD').split('').filter(c => c.charCodeAt(0) < 768 || c.charCodeAt(0) > 879).join('').trim();
const tabTxt = (b) => `${b} | ${b} | ${b}\n${b} | ${b} | ${b}\n${b} | ${b} | ${b}`;
const winVelha = (b, s) => (b===s&&b===s&&b===s)||(b===s&&b===s&&b===s)||(b===s&&b===s&&b===s)||(b===s&&b===s&&b===s)||(b===s&&b===s&&b===s)||(b===s&&b===s&&b===s)||(b===s&&b===s&&b===s)||(b===s&&b===s&&b===s);

async function enviarEmojiMM(sock, from) {
    const mm = salasMM.get(from);
    if (!mm) return;
    const item = emojisMM[Math.floor(Math.random() * emojisMM.length)];
    mm.emojiAtual = item; mm.atirador = null;
    const vivos = [...mm.jogadores.entries()].filter(([, v]) => v > 0);
    const lista = vivos.map(([j, v]) => `➣ @${numId(j)} (${'❤️'.repeat(v)})`).join('\n');
    await sock.sendMessage(from, { text: `⚔️ *RODADA MATA-MATA!*\n\n❓ *QUAL É O NOME DESTE EMOJI?*\n\n👉  ${item.e}  👈\n\n👥 *SOBREVIVENTES:*\n${lista}`, mentions: vivos.map(([j]) => j) });
}

async function novaRodada(sock, from) {
    const t = torneios.get(from);
    if (!t) return;
    clearTimeout(t.timer);
    if (t.tipo === 'matematica') { const a = Math.floor(Math.random() * 40) + 10, b = Math.floor(Math.random() * 20) + 5; t.atual = { p: `Quanto é *${a} + ${b}*?`, r: String(a + b) }; }
    else if (t.tipo === 'charada') t.atual = charadas[Math.floor(Math.random() * charadas.length)];
    else t.atual = quiz[Math.floor(Math.random() * quiz.length)];
    await sock.sendMessage(from, { text: `🎮 *${t.tipo.toUpperCase()} (30s | +10 pts | Meta: 100)*\n\n❓ ${t.atual.p}\n\n_Use !resposta sua_resposta_` }).catch(() => {});
    t.timer = setTimeout(() => { if (torneios.has(from)) novaRodada(sock, from); }, 30000);
}

async function gerenciarJogos(sock, msg, from, cmd, partes, argTexto, sender, isAdmin, isDono, reply) {
    if (!db.placar) db.placar = {};
    const idUser = numId(sender);

    if (cmd === 'matamata') {
        if (!from.endsWith('@g.us')) return reply('Use *!matamata* num grupo!');
        salasMM.set(from, { fase: 'inscricao', jogadores: new Map(), emojiAtual: null, atirador: null });
        return reply('⚔️🔥 *ARENA MATA-MATA ABERTA!* 🔥⚔️\n\n📝 Digite *!up* para entrar (4 vidas ❤️❤️❤️❤️).\n👑 *ADM/Dono:* digite *!comecar* para iniciar!');
    }
    if (cmd === 'up') {
        const mm = salasMM.get(from);
        if (!mm || mm.fase !== 'inscricao') return reply('Nenhuma sala aberta. Use *!matamata*!');
        if (mm.jogadores.has(sender)) return reply('Você já entrou!');
        mm.jogadores.set(sender, 4);
        const lista = [...mm.jogadores.keys()].map(j => `➣ @${numId(j)} (❤️❤️❤️❤️)`).join('\n');
        return sock.sendMessage(from, { text: `✅ @${idUser} entrou!\n\n👥 *PARTICIPANTES (${mm.jogadores.size}):*\n${lista}\n\n_ADM/Dono: digite *!comecar*_`, mentions: [...mm.jogadores.keys()] }, { quoted: msg });
    }
    if (cmd === 'comecar') {
        const mm = salasMM.get(from);
        if (!mm || mm.fase !== 'inscricao') return reply('Abra com *!matamata* primeiro!');
        if (!isAdmin && !isDono) return reply('🛡️ Apenas Admins ou Dono!');
        if (mm.jogadores.size < 2) return reply('Precisa de pelo menos 2 jogadores (*!up*)!');
        mm.fase = 'jogando'; await enviarEmojiMM(sock, from); return true;
    }
    if (cmd === 'matar') {
        const mm = salasMM.get(from);
        if (!mm || mm.fase !== 'jogando') return reply('Nenhum Mata-Mata ativo.');
        if (mm.atirador !== sender) return reply('⏳ Acerte o nome do emoji primeiro!');
        const ctx = msg.message?.extendedTextMessage?.contextInfo;
        const alvo = ctx?.mentionedJid?.at(0) || ctx?.participant;
        if (!alvo || !mm.jogadores.has(alvo) || mm.jogadores.get(alvo) <= 0 || alvo === sender) return reply('Marque um oponente vivo válido! Ex: *!matar @user*');
        const vidas = mm.jogadores.get(alvo) - 1;
        mm.jogadores.set(alvo, vidas); mm.atirador = null; mm.emojiAtual = null;
        db.placar[sender] = (db.placar[sender] || 0) + 10; salvarDB();
        const pts = db.placar[sender];
        await sock.sendMessage(from, { text: `💥🔫 @${idUser} atacou @${numId(alvo)} (${vidas > 0 ? '❤️'.repeat(vidas) : 'ELIMINADO 💀'})!\n⭐ @${idUser}: *+10 pts* (Total: *${pts}/100*)`, mentions: [sender, alvo] });
        if (pts >= 100) { salasMM.delete(from); return sock.sendMessage(from, { text: `🏆 *FIM DE JOGO!* @${idUser} atingiu *100 PONTOS*!`, mentions: [sender] }); }
        const vivos = [...mm.jogadores.entries()].filter(([, v]) => v > 0);
        if (vivos.length <= 1) { salasMM.delete(from); return sock.sendMessage(from, { text: `👑 *SOBREVIVENTE VENCEDOR:* @${numId(vivos)}!`, mentions: [vivos] }); }
        setTimeout(() => enviarEmojiMM(sock, from), 2500); return true;
    }
    if (['quiz', 'matematica', 'charada', 'adivinha'].includes(cmd)) { torneios.set(from, { tipo: cmd, atual: null, timer: null }); await novaRodada(sock, from); return true; }
    if (cmd === 'resposta' || cmd === 'r') {
        const t = torneios.get(from);
        if (!t || !t.atual) return reply('Use *!quiz*, *!matematica* ou *!charada*.');
        if (norm(argTexto) === norm(t.atual.r)) {
            clearTimeout(t.timer); db.placar[sender] = (db.placar[sender] || 0) + 10; salvarDB();
            const pts = db.placar[sender];
            if (pts >= 100) { torneios.delete(from); return sock.sendMessage(from, { text: `🏆 *FIM DE JOGO!* @${idUser} venceu com *${pts} pts*!`, mentions: [sender] }); }
            await sock.sendMessage(from, { text: `✅ @${idUser} acertou! *+10 pts* (*${pts}/100*)`, mentions: [sender] }, { quoted: msg });
            setTimeout(() => novaRodada(sock, from), 3000); return true;
        }
        return reply('❌ Resposta errada!');
    }
    if (cmd === 'velha') {
        const ctx = msg.message?.extendedTextMessage?.contextInfo, adv = ctx?.mentionedJid?.at(0) || ctx?.participant;
        if (!adv || adv === sender) return reply('Ex: *!velha @amigo*');
        const tab = ['1️⃣','2️⃣','3️⃣','4️⃣','5️⃣','6️⃣','7️⃣','8️⃣','9️⃣'];
        velhas.set(from, { p1: sender, p2: adv, vez: sender, tab });
        return sock.sendMessage(from, { text: `⭕❌ *VELHA*\n\n${tabTxt(tab)}\n\n👉 Vez: @${idUser} (*!jogar 5*)`, mentions: [sender, adv] }, { quoted: msg });
    }
    if (cmd === 'jogar') {
        const v = velhas.get(from);
        if (!v || sender !== v.vez) return reply('Aguarde sua vez ou use *!velha @amigo*.');
        const pos = parseInt(argTexto, 10) - 1;
        if (isNaN(pos) || pos < 0 || pos > 8 || v.tab[pos] === '❌' || v.tab[pos] === '⭕') return reply('Escolha livre de 1 a 9!');
        const s = sender === v.p1 ? '❌' : '⭕'; v.tab[pos] = s;
        if (winVelha(v.tab, s)) { velhas.delete(from); db.placar[sender] = (db.placar[sender] || 0) + 10; salvarDB(); return sock.sendMessage(from, { text: `🎉 *VITÓRIA!* @${idUser} (*+10 pts*)\n\n${tabTxt(v.tab)}`, mentions: [sender] }, { quoted: msg }); }
        if (!v.tab.some(c => c !== '❌' && c !== '⭕')) { velhas.delete(from); return reply(`🤝 *EMPATE!*\n\n${tabTxt(v.tab)}`); }
        v.vez = sender === v.p1 ? v.p2 : v.p1;
        return sock.sendMessage(from, { text: `⭕❌ *VELHA*\n\n${tabTxt(v.tab)}\n\n👉 Vez: @${numId(v.vez)}`, mentions: [v.vez] }, { quoted: msg });
    }
    if (cmd === 'rank') { const l = Object.entries(db.placar).sort((a, b) => b - a).slice(0, 10); return l.length ? sock.sendMessage(from, { text: `🏆 *RANKING*\n\n${l.map(([j, p], i) => `${i + 1}º ➣ @${numId(j)} — *${p} pts*`).join('\n')}`, mentions: l.map(x => x) }, { quoted: msg }) : reply('📊 Ranking vazio!'); }
    if (cmd === 'parar') { if (!isAdmin && !isDono) return reply('🛡️ Apenas Admins ou Dono.'); if (torneios.has(from)) { clearTimeout(torneios.get(from).timer); torneios.delete(from); } velhas.delete(from); salasMM.delete(from); return reply('🛑 Jogo encerrado!'); }
    if (cmd === 'dado') return reply(`🎲 Dado: *${Math.floor(Math.random() * 6) + 1}*`);
    if (cmd === 'moeda') return reply(`🪙 Moeda: *${Math.random() < 0.5 ? 'CARA' : 'COROA'}*`);
    return null;
}

function checarEmojiMataMata(sock, msg, from, sender) {
    const mm = salasMM.get(from);
    if (!mm || mm.fase !== 'jogando' || !mm.emojiAtual || mm.atirador || !mm.jogadores.has(sender) || mm.jogadores.get(sender) <= 0) return false;
    const m = msg.message?.ephemeralMessage?.message || msg.message || {};
    const palpite = norm(m.conversation || m.extendedTextMessage?.text || '');
    if (palpite && mm.emojiAtual.n.includes(palpite)) {
        const nomeCerto = mm.emojiAtual.n;
        mm.atirador = sender; mm.emojiAtual = null;
    }
module.exports = { gerenciarJogos, checarEmojiMataMata };

