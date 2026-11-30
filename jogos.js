const { db, salvarDB } = require('./database');
const torneios = new Map();
const velhas = new Map();
const salasMM = new Map();

const emojisMM = [
    { e: '🔥', n: ['fogo', 'chama'] },
    { e: '⚡', n: ['raio', 'relampago', 'energia'] },
    { e: '💀', n: ['caveira', 'cranio'] },
    { e: '🎯', n: ['alvo', 'dardo'] },
    { e: '💣', n: ['bomba'] },
    { e: '👑', n: ['coroa'] },
    { e: '🐉', n: ['dragao'] },
    { e: '🦁', n: ['leao'] },
    { e: '🚀', n: ['foguete'] },
    { e: '💎', n: ['diamante', 'joia'] },
    { e: '🎲', n: ['dado'] },
    { e: '🏆', n: ['trofeu', 'taca'] },
    { e: '🐺', n: ['lobo'] },
    { e: '🐍', n: ['cobra', 'serpente'] },
    { e: '🦅', n: ['aguia', 'gaviao'] },
    { e: '🍎', n: ['maca'] },
    { e: '🍌', n: ['banana'] },
    { e: '⚽', n: ['bola', 'futebol'] },
    { e: '🎸', n: ['guitarra', 'violao'] },
    { e: '⏰', n: ['relogio', 'despertador'] },
    { e: '🔑', n: ['chave'] },
    { e: '⚓', n: ['ancora'] },
    { e: '👻', n: ['fantasma'] },
    { e: '🤖', n: ['robo'] },
    { e: '👽', n: ['alien', 'alienigena', 'et'] },
    { e: '🦈', n: ['tubarao'] },
    { e: '🐢', n: ['tartaruga', 'cagado'] },
    { e: '🦋', n: ['borboleta'] },
    { e: '🌵', n: ['cacto'] },
    { e: '🌋', n: ['vulcao'] }
];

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

const numId = (j) => String(j || '').split('@').at(0).split(':').at(0);
const norm = (t) => String(t || '').toLowerCase().normalize('NFD').split('').filter(c => c.charCodeAt(0) < 768 || c.charCodeAt(0) > 879).join('').trim();
const tabTxt = (b) => `${b} | ${b} | ${b}\n${b} | ${b} | ${b}\n${b} | ${b} | ${b}`;
const winVelha = (b, s) => (b===s&&b===s&&b===s)||(b===s&&b===s&&b===s)||(b===s&&b===s&&b===s)||(b===s&&b===s&&b===s)||(b===s&&b===s&&b===s)||(b===s&&b===s&&b===s)||(b===s&&b===s&&b===s)||(b===s&&b===s&&b===s);

function pegarTextoMsg(msg) {
    const m = msg.message?.ephemeralMessage?.message || msg.message || {};
    return (m.conversation || m.extendedTextMessage?.text || '').trim();
}

async function enviarEmojiMM(sock, from) {
    const mm = salasMM.get(from);
    if (!mm) return;
    const item = emojisMM[Math.floor(Math.random() * emojisMM.length)];
    mm.emojiAtual = item;
    mm.atirador = null;
    const vivos = [...mm.jogadores.entries()].filter(([, v]) => v > 0);
    const lista = vivos.map(([j, v]) => `➣ @${numId(j)} (${'❤️'.repeat(v)})`).join('\n');
    await sock.sendMessage(from, {
        text: `⚔️ *RODADA MATA-MATA!*\n\n❓ *QUAL É O NOME DESTE EMOJI?*\n\n👉  ${item.e}  👈\n\n_(Digite o nome do emoji no chat para atacar!)_\n\n👥 *SOBREVIVENTES:*\n${lista}`,
        mentions: vivos.map(([j]) => j)
    });
}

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
    const idUser = numId(sender);

    if (cmd === 'matamata') {
        if (!from.endsWith('@g.us')) return reply('Use *!matamata* dentro de um grupo!');
        salasMM.set(from, { fase: 'inscricao', jogadores: new Map(), emojiAtual: null, atirador: null });
        return reply('⚔️🔥 *ARENA MATA-MATA ABERTA!* 🔥⚔️\n\n📝 Digite *!up* para participar (cada jogador começa com *4 vidas ❤️❤️❤️❤️*).\n👑 Quando todos entrarem, um *ADM* ou *Dono* digita *!comecar*!');
    }

    if (cmd === 'up') {
        const mm = salasMM.get(from);
        if (!mm || mm.fase !== 'inscricao') return reply('Nenhuma inscrição aberta. Inicie com *!matamata*!');
        if (mm.jogadores.has(sender)) return reply('Você já está na lista!');
        mm.jogadores.set(sender, 4);
        const lista = [...mm.jogadores.keys()].map(j => `➣ @${numId(j)} (❤️❤️❤️❤️)`).join('\n');
        return sock.sendMessage(from, { text: `✅ @${idUser} entrou no Mata-Mata!\n\n👥 *PARTICIPANTES (${mm.jogadores.size}):*\n${lista}\n\n_ADM/Dono: digite *!comecar* para iniciar!_`, mentions: [...mm.jogadores.keys()] }, { quoted: msg });
    }

    if (cmd === 'comecar') {
        const mm = salasMM.get(from);
        if (!mm || mm.fase !== 'inscricao') return reply('Abra uma sala primeiro com *!matamata*!');
        if (!isAdmin && !isDono) return reply('🛡️ Apenas *Admins* ou *Dono* podem usar *!comecar*!');
        if (mm.jogadores.size < 2) return reply('Precisa de pelo menos *2 participantes* (*!up*) para começar!');
        mm.fase = 'jogando';
        await enviarEmojiMM(sock, from);
        return true;
    }

    if (cmd === 'matar') {
        const mm = salasMM.get(from);
        if (!mm || mm.fase !== 'jogando') return reply('Nenhum Mata-Mata em andamento.');
        if (mm.atirador !== sender) return reply('⏳ Você precisa acertar o nome do emoji primeiro para poder matar!');
        const ctx = msg.message?.extendedTextMessage?.contextInfo;
        const alvo = ctx?.mentionedJid?.at(0) || ctx?.participant;
        if (!alvo || !mm.jogadores.has(alvo) || mm.jogadores.get(alvo) <= 0) return reply('Marque um participante vivo válido! Ex: *!matar @user*');
        if (alvo === sender) return reply('Você não pode matar a si mesmo!');

        const vidasRest = mm.jogadores.get(alvo) - 1;
        mm.jogadores.set(alvo, vidasRest);
        mm.atirador = null;
        mm.emojiAtual = null;

        db.placar[sender] = (db.placar[sender] || 0) + 10;
        salvarDB();
        const pts = db.placar[sender];

        const statusAlvo = vidasRest > 0 ? `ficou com *${vidasRest} vida(s)* (${'❤️'.repeat(vidasRest)})` : `foi *ELIMINADO(A)* 💀!`;
        await sock.sendMessage(from, { text: `💥🔫 @${idUser} atacou @${numId(alvo)}! O alvo ${statusAlvo}\n⭐ @${idUser} ganhou *+10 pts* (Total: *${pts}/100*)`, mentions: [sender, alvo] });

        if (pts >= 100) {
            salasMM.delete(from);
            return sock.sendMessage(from, { text: `🏁🏆 *FIM DE JOGO — 100 PONTOS ATINGIDOS!* 🏆🏁\n\n👑 *CAMPEÃO:* @${idUser} com *${pts} pontos*!`, mentions: [sender] });
        }

        const vivos = [...mm.jogadores.entries()].filter(([, v]) => v > 0);
        if (vivos.length <= 1) {
            const campeao = vivos.at(0)?.at(0) || sender;
            salasMM.delete(from);
            return sock.sendMessage(from, { text: `👑🏆 *ÚLTIMO SOBREVIVENTE!* @${numId(campeao)} venceu a arena com *${db.placar[campeao] || pts} pts*!`, mentions: [campeao] });
        }

        setTimeout(() => enviarEmojiMM(sock, from), 2500);
        return true;
    }

    if (['quiz', 'matematica', 'charada', 'adivinha'].includes(cmd)) {
        torneios.set(from, { tipo: cmd, atual: null, timer: null });
        await novaRodada(sock, from);
        return true;
    }
    if (cmd === 'resposta' || cmd === 'r') {
        const t = torneios.get(from);
        if (!t || !t.atual) return reply('Inicie com *!quiz*, *!matematica* ou *!charada*.');
        if (norm(argTexto) === norm(t.atual.r)) {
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
    if (cmd === 'velha') {
        const ctx = msg.message?.extendedTextMessage?.contextInfo;
        const adv = ctx?.mentionedJid?.at(0) || ctx?.participant;
        if (!adv || adv === sender) return reply('Marque um amigo! Ex: *!velha @amigo*');
        const tab = ['1️⃣','2️⃣','3️⃣','4️⃣','5️⃣','6️⃣','7️⃣','8️⃣','9️⃣'];
        velhas.set(from, { p1: sender, p2: adv, vez: sender, tab });
        return sock.sendMessage(from, { text: `⭕❌ *JOGO DA VELHA*\n❌ @${idUser} 🆚 ⭕ @${numId(adv)}\n\n${tabTxt(tab)}\n\n👉 *Vez de:* @${idUser} (*!jogar 5*)`, mentions: [sender, adv] }, { quoted: msg });
    }
    if (cmd === 'jogar') {
        const v = velhas.get(from);
        if (!v) return reply('Comece com *!velha @amigo*');
        if (sender !== v.vez) return reply('⏳ Não é sua vez!');
        const pos = parseInt(argTexto, 10) - 1;
        if (isNaN(pos) || pos < 0 || pos > 8 || v.tab[pos] === '❌' || v.tab[pos] === '⭕') return reply('Escolha livre de *1 a 9*! Ex: *!jogar 5*');
        const s = sender === v.p1 ? '❌' : '⭕'; v.tab[pos] = s;
