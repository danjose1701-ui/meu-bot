const { db, salvarDB } = require('./database');
const torneios = new Map();
const partidasVelha = new Map();

const bancoQuiz = [
    { p: 'Capital de Angola?\nA) Benguela\nB) Luanda\nC) Huambo\nD) Lobito', r: 'b', ex: 'B) Luanda' },
    { p: 'Maior planeta do Sistema Solar?\nA) Marte\nB) Terra\nC) Júpiter\nD) Saturno', r: 'c', ex: 'C) Júpiter' },
    { p: 'Segundos em 1 hora?\nA) 3600\nB) 1800\nC) 600\nD) 7200', r: 'a', ex: 'A) 3600' },
    { p: 'Símbolo químico do Ouro?\nA) Ag\nB) Fe\nC) Au\nD) Go', r: 'c', ex: 'C) Au' },
    { p: 'Moeda oficial de Angola?\nA) Euro\nB) Metical\nC) Real\nD) Kwanza', r: 'd', ex: 'D) Kwanza' },
    { p: 'Lados de um hexágono?\nA) 5\nB) 6\nC) 7\nD) 8', r: 'b', ex: 'B) 6' }
];
const bancoCharada = [
    { p: 'O que é, o que é: cai em pé e corre deitado?', r: 'chuva' },
    { p: 'O que é, o que é: tem dentes, mas não morde?', r: 'pente' },
    { p: 'O que é, o que é: quanto mais se tira, maior fica?', r: 'buraco' },
    { p: 'O que é, o que é: anda com os pés na cabeça?', r: 'piolho' },
    { p: 'O que é, o que é: tem capa mas não lê, tem folhas mas não é árvore?', r: 'livro' }
];
const bancoAdivinha = [
    { p: 'Fruta amarela comum em Angola: *B _ N _ N _*', r: 'banana' },
    { p: 'Meio de transporte aéreo: *A V _ _ O*', r: 'aviao' },
    { p: 'Astro que ilumina o dia: *S _ L*', r: 'sol' },
    { p: 'Capital de Portugal: *L I S _ O A*', r: 'lisboa' },
    { p: 'Esporte mais popular do mundo: *F U T E _ O L*', r: 'futebol' }
];

function norm(t) {
    return String(t || '').toLowerCase().normalize('NFD').split('').filter(c => c.charCodeAt(0) < 768 || c.charCodeAt(0) > 879).join('').trim();
}
function desenharTab(b) {
    return `${b[0]} | ${b[1]} | ${b[2]}\n${b[3]} | ${b[4]} | ${b[5]}\n${b[6]} | ${b[7]} | ${b[8]}`;
}

function gerarDesafio(tipo) {
    if (tipo === 'matematica') {
        const a = Math.floor(Math.random() * 45) + 10;
        const b = Math.floor(Math.random() * 35) + 5;
        const op = ['+', '-', '*'][Math.floor(Math.random() * 3)];
        const res = op === '+' ? a + b : (op === '-' ? a - b : a * b);
        return { pergunta: `Quanto é *${a} ${op} ${b}*?`, resposta: String(res), ex: String(res) };
    }
    if (tipo === 'quiz') {
        const i = bancoQuiz[Math.floor(Math.random() * bancoQuiz.length)];
        return { pergunta: i.p, resposta: i.r, ex: i.ex };
    }
    const lista = tipo === 'charada' ? bancoCharada : bancoAdivinha;
    const item = lista[Math.floor(Math.random() * lista.length)];
    return { pergunta: item.p, resposta: item.r, ex: item.r };
}

async function lancarRodada(sock, from) {
    const t = torneios.get(from);
    if (!t) return;
    if (t.timer) clearTimeout(t.timer);
    t.rodada += 1;
    t.atual = gerarDesafio(t.tipo);
    const dica = t.tipo === 'quiz' ? '*!resposta a*, *b*, *c* ou *d*' : '*!resposta sua_resposta*';
    await sock.sendMessage(from, { text: `╭━━〔 🎮 *${t.tipo.toUpperCase()} — PERGUNTA #${t.rodada}* 〕━━╮\n┃ ⏱️ *Tempo:* 30s | 🎯 *Acerto:* +10 pts (Meta: 100)\n╰━━━━━━━━━━━━━━━━━━━━━━━━━━╯\n\n❓ ${t.atual.pergunta}\n\n💡 _Responda com ${dica}_` }).catch(() => {});
    t.timer = setTimeout(async () => {
        if (!torneios.has(from)) return;
        await sock.sendMessage(from, { text: `⌛ *TEMPO ESGOTADO (30s)!*\n✅ *Resposta:* *${t.atual.ex}*\n\n⚡ _Próxima pergunta em 3s..._` }).catch(() => {});
        setTimeout(() => lancarRodada(sock, from), 3000);
    }, 30000);
}

async function fimDeJogo100(sock, from, sender, respFinal) {
    const idUser = String(sender || '').split('@')[0].split(':')[0];
    if (!db.economia) db.economia = {};
    if (!db.placar) db.placar = {};
    db.economia[idUser] = (db.economia[idUser] || 0) + 1000;
    salvarDB();
    const top = Object.entries(db.placar).sort((a, b) => b[1] - a[1])[0] || [sender, 100];
    const topNum = top[0].split('@')[0].split(':')[0];
    await sock.sendMessage(from, { text: `🏁🏆 *FIM DO JOGO — 100 PONTOS ATINGIDOS!* 🏆🏁\n\n👑 *VENCEDOR:* @${topNum} (*${top[1]} pontos*)\n💰 *Prêmio:* +1.000 Kz!${respFinal ? `\n✅ *Última resposta:* ${respFinal}` : ''}`, mentions: [...new Set([sender, top[0]])] }).catch(() => {});
}

function checarVitoriaVelha(b, s) {
    return (b[0]===s&&b[1]===s&&b[2]===s)||(b[3]===s&&b[4]===s&&b[5]===s)||(b[6]===s&&b[7]===s&&b[8]===s)||
           (b[0]===s&&b[3]===s&&b[6]===s)||(b[1]===s&&b[4]===s&&b[7]===s)||(b[2]===s&&b[5]===s&&b[8]===s)||
           (b[0]===s&&b[4]===s&&b[8]===s)||(b[2]===s&&b[4]===s&&b[6]===s);
}

async function gerenciarJogos(sock, msg, from, cmd, partes, argTexto, sender, isAdmin, isDono, reply) {
    if (!db.placar) db.placar = {};
    const idUser = String(sender || '').split('@')[0].split(':')[0];

    if (['quiz', 'matematica', 'charada', 'adivinha'].includes(cmd)) {
        if (torneios.has(from)) return reply('⚠️ Já existe um jogo ativo! Use *!resposta* ou *!parar*.');
        torneios.set(from, { tipo: cmd, rodada: 0, atual: null, timer: null });
        await reply(`🚀 *JOGO DE ${cmd.toUpperCase()} INICIADO!*\n⭐ Cada acerto vale *+10 pontos*. Vence quem chegar a *100 pontos*!`);
        await lancarRodada(sock, from);
        return true;
    }

    if (cmd === 'resposta' || cmd === 'r') {
        const t = torneios.get(from);
        if (!t || !t.atual) return reply('Nenhum jogo ativo. Inicie com *!quiz*, *!matematica*, *!charada* ou *!adivinha*.');
        if (!argTexto) return reply('Digite sua resposta! Ex: *!resposta b*');
        const palpite = norm(argTexto);
        const correta = norm(t.atual.resposta);
        if (palpite === correta || (t.tipo === 'quiz' && norm(t.atual.ex).includes(palpite) && palpite.length >= 3)) {
            if (t.timer) clearTimeout(t.timer);
            const respEx = t.atual.ex;
            t.atual = null;
            db.placar[sender] = (db.placar[sender] || 0) + 10;
            salvarDB();
            const pts = db.placar[sender];
            if (pts >= 100) {
                torneios.delete(from);
                await fimDeJogo100(sock, from, sender, respEx);
                return true;
            }
            await sock.sendMessage(from, { text: `✅ *ACERTOU!*\n👤 @${idUser} ganhou *+10 pontos* (Total: *${pts} / 100 pts*)\n\n⚡ _Mandando próxima pergunta em 3s..._`, mentions: [sender] }, { quoted: msg });
            setTimeout(() => lancarRodada(sock, from), 3000);
            return true;
        }
        return reply('❌ Resposta errada! Tente novamente.');
    }

    if (cmd === 'parar') {
        if (!torneios.has(from) && !partidasVelha.has(from)) return reply('Nenhum jogo rodando aqui.');
        if (!isAdmin && !isDono) return reply('🛡️ Apenas *Admins* ou *Hospedeiro* podem parar o jogo.');
        if (torneios.has(from)) {
            clearTimeout(torneios.get(from).timer);
            torneios.delete(from);
        }
        partidasVelha.delete(from);
        return sock.sendMessage(from, { text: `🛑 *JOGO ENCERRADO* por @${idUser}!`, mentions: [sender] }, { quoted: msg });
    }

    if (cmd === 'velha') {
        const ctx = msg.message && msg.message.extendedTextMessage && msg.message.extendedTextMessage.contextInfo;
        const mencoes = (ctx && ctx.mentionedJid) || [];
        const adv = mencoes[0] || (ctx && ctx.participant);
        if (!adv || adv === sender) return reply('Marque um adversário! Ex: *!velha @amigo*');
        const tab = ['1️⃣','2️⃣','3️⃣','4️⃣','5️⃣','6️⃣','7️⃣','8️⃣','9️⃣'];
        partidasVelha.set(from, { p1: sender, p2: adv, vez: sender, tab });
        return sock.sendMessage(from, { text: `⭕❌ *JOGO DA VELHA*\n❌ @${idUser} 🆚 ⭕ @${adv.split('@')[0]}\n\n${desenharTab(tab)}\n\n👉 *Vez de:* @${idUser} (digite *!jogar 5*)`, mentions: [sender, adv] }, { quoted: msg });
    }

    if (cmd === 'jogar') {
        const v = partidasVelha.get(from);
        if (!v) return reply('Comece com *!velha @amigo*');
        if (sender !== v.vez) return reply('⏳ Aguarde sua vez!');
        const argPos = Array.isArray(partes) ? partes[0] : partes;
        const pos = parseInt(argPos, 10) - 1;
        if (isNaN(pos) || pos < 0 || pos > 8 || v.tab[pos] === '❌' || v.tab[pos] === '⭕') return reply('Escolha um número livre de *1 a 9*! Ex: *!jogar 5*');
        const simb = sender === v.p1 ? '❌' : '⭕';
        v.tab[pos] = simb;
        if (checarVitoriaVelha(v.tab, simb)) {
            partidasVelha.delete(from);
            db.placar[sender] = (db.placar[sender] || 0) + 10;
            salvarDB();
            const pts = db.placar[sender];
            if (pts >= 100) {
                await fimDeJogo100(sock, from, sender, 'Vitória no Jogo da Velha');
                return true;
            }
            return sock.sendMessage(from, { text: `🎉 *VITÓRIA NO JOGO DA VELHA!*\n\n${desenharTab(v.tab)}\n\n🏆 @${idUser} (*+10 pts* | Total: *${pts}/100*)`, mentions: [sender] }, { quoted: msg });
        }
        if (!v.tab.some(c => c !== '❌' && c !== '⭕')) {
            partidasVelha.delete(from);
            return reply(`🤝 *EMPATE!*\n\n${desenharTab(v.tab)}`);
        }
        v.vez = sender === v.p1 ? v.p2 : v.p1;
        return sock.sendMessage(from, { text: `⭕❌ *JOGO DA VELHA*\n\n${desenharTab(v.tab)}\n\n👉 *Vez de:* @${v.vez.split('@')[0]} (digite *!jogar 1..9*)`, mentions: [v.vez] }, { quoted: msg });
    }

    if (cmd === 'rank') {
        const lista = Object.entries(db.placar).sort((a, b) => b[1] - a[1]).slice(0, 10);
        if (!lista.length) return reply('📊 Ranking vazio! Jogue *!quiz* ou *!matematica* para ganhar +10 pts.');
        const txt = lista.map(([jid, pts], i) => `${i + 1}º ➣ @${jid.split('@')[0]} — *${pts} pts*`).join('\n');
        return sock.sendMessage(from, { text: `╭━━〔 🏆 *RANKING (META: 100 PTS)* 〕━━╮\n\n${txt}\n\n╰━━━━━━━━━━━━━━━━━━━━━━━━━━╯`, mentions: lista.map(x => x[0]) }, { quoted: msg });
    }

    if (cmd === 'ppt') {
        const argPpt = Array.isArray(partes) ? partes[0] : partes;
        const esc = norm(argPpt);
        const ops = ['pedra', 'papel', 'tesoura'];
