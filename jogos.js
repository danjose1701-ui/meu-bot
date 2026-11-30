const { db, salvarDB } = require('./database');

const torneios = new Map();
const partidasVelha = new Map();

const bancoQuiz = [
    { p: 'Qual é a capital de Angola?\nA) Benguela\nB) Luanda\nC) Huambo\nD) Lobito', r: 'b', textoCerta: 'B) Luanda' },
    { p: 'Qual o maior planeta do Sistema Solar?\nA) Marte\nB) Terra\nC) Júpiter\nD) Saturno', r: 'c', textoCerta: 'C) Júpiter' },
    { p: 'Quantos segundos tem 1 hora?\nA) 3600\nB) 1800\nC) 600\nD) 7200', r: 'a', textoCerta: 'A) 3600' },
    { p: 'Qual é o símbolo químico do Ouro?\nA) Ag\nB) Fe\nC) Au\nD) Go', r: 'c', textoCerta: 'C) Au' },
    { p: 'Qual é a moeda oficial de Angola?\nA) Euro\nB) Metical\nC) Real\nD) Kwanza', r: 'd', textoCerta: 'D) Kwanza' },
    { p: 'Quantos lados tem um hexágono?\nA) 5\nB) 6\nC) 7\nD) 8', r: 'b', textoCerta: 'B) 6' },
    { p: 'Qual planeta é conhecido como Planeta Vermelho?\nA) Vênus\nB) Mercúrio\nC) Marte\nD) Urano', r: 'c', textoCerta: 'C) Marte' },
    { p: 'Qual animal é conhecido como Rei da Selva?\nA) Tigre\nB) Leão\nC) Elefante\nD) Lobo', r: 'b', textoCerta: 'B) Leão' }
];

const bancoCharada = [
    { p: 'O que é, o que é: cai em pé e corre deitado?', r: 'chuva' },
    { p: 'O que é, o que é: tem dentes, mas não morde?', r: 'pente' },
    { p: 'O que é, o que é: quanto mais se tira, maior fica?', r: 'buraco' },
    { p: 'O que é, o que é: anda com os pés na cabeça?', r: 'piolho' },
    { p: 'O que é, o que é: tem coroa mas não é rei, tem escamas mas não é peixe?', r: 'abacaxi' },
    { p: 'O que é, o que é: nasce grande e morre pequeno?', r: 'lapis' },
    { p: 'O que é, o que é: enche uma casa mas não enche uma mão?', r: 'botao' },
    { p: 'O que é, o que é: tem capa mas não lê, tem folhas mas não é árvore?', r: 'livro' }
];

const bancoAdivinha = [
    { p: 'Fruta amarela muito comum em Angola: *B _ N _ N _*', r: 'banana' },
    { p: 'Meio de transporte aéreo: *A V _ _ O*', r: 'aviao' },
    { p: 'Astro que ilumina o dia: *S _ L*', r: 'sol' },
    { p: 'Aparelho usado para ligar: *T E L E _ O N E*', r: 'telefone' },
    { p: 'Bebida essencial para a vida: *A G _ A*', r: 'agua' },
    { p: 'Capital de Portugal: *L I S _ O A*', r: 'lisboa' },
    { p: 'Esporte mais popular do mundo: *F U T E _ O L*', r: 'futebol' }
];

const norm = (t) => (t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();

function gerarDesafio(tipo) {
    if (tipo === 'matematica') {
        const a = Math.floor(Math.random() * 45) + 10;
        const b = Math.floor(Math.random() * 35) + 5;
        const ops = ['+', '-', '*'];
        const op = ops[Math.floor(Math.random() * ops.length)];
        const res = op === '+' ? a + b : (op === '-' ? a - b : a * b);
        return { pergunta: `Quanto é *${a} ${op} ${b}*?`, resposta: String(res), exibicao: String(res) };
    }
    if (tipo === 'quiz') {
        const item = bancoQuiz[Math.floor(Math.random() * bancoQuiz.length)];
        return { pergunta: item.p, resposta: item.r, exibicao: item.textoCerta };
    }
    const lista = tipo === 'charada' ? bancoCharada : bancoAdivinha;
    const item = lista[Math.floor(Math.random() * lista.length)];
    return { pergunta: item.p, resposta: item.r, exibicao: item.r };
}

async function lancarRodada(sock, from) {
    const t = torneios.get(from);
    if (!t) return;
    clearTimeout(t.timer);
    t.rodada += 1;
    const desafio = gerarDesafio(t.tipo);
    t.atual = desafio;

    const dica = t.tipo === 'quiz' ? '*!resposta a*, *b*, *c* ou *d*' : '*!resposta sua_resposta*';
    await sock.sendMessage(from, {
        text: `╭━━〔 🎮 *${t.tipo.toUpperCase()} — PERGUNTA #${t.rodada}* 〕━━╮\n┃ ⏱️ *Duração:* 30 segundos\n┃ 🎯 *Acerto:* +10 pontos (Meta: 100 pts)\n╰━━━━━━━━━━━━━━━━━━━━━━━━━━╯\n\n❓ ${desafio.pergunta}\n\n💡 _Responda com ${dica}_`
    });

    t.timer = setTimeout(async () => {
        if (!torneios.has(from)) return;
        await sock.sendMessage(from, {
            text: `⌛ *TEMPO ESGOTADO (30s)!*\n✅ *Resposta certa:* *${desafio.exibicao}*\n\n⚡ _Enviando próxima pergunta em 3 segundos..._`
        });
        setTimeout(() => lancarRodada(sock, from), 3000);
    }, 30000);
}

async function finalizarPorCemPontos(sock, from, sender, ultimaResposta) {
    const idUser = (sender || '').split('@').at(0).split(':').at(0);
    if (!db.economia) db.economia = {};
    db.economia[idUser] = (db.economia[idUser] || 0) + 1000;
    salvarDB();

    const rankingSala = Object.entries(db.placar || {}).sort((a, b) => b - a);
    const [topJid, topPts] = rankingSala.at(0) || [sender, 100];
    const topNum = topJid.split('@').at(0).split(':').at(0);

    await sock.sendMessage(from, {
        text: `🏁🏆 *FIM DO JOGO — META DE 100 PONTOS ATINGIDA!* 🏆🏁\n\n👑 *VENCEDOR COM MAIS PONTOS:* @${topNum}\n⭐ *Pontuação Total:* *${topPts} pontos*\n💰 *Prêmio:* +1.000 Kz adicionados à carteira!${ultimaResposta ? `\n✅ *Última resposta:* ${ultimaResposta}` : ''}`,
        mentions: [...new Set([sender, topJid])]
    });
}

async function gerenciarJogos(sock, msg, from, cmd, partes, argTexto, sender, isAdmin, isDono, reply) {
    const idUser = (sender || '').split('@').at(0).split(':').at(0);

    if (['quiz', 'matematica', 'charada', 'adivinha'].includes(cmd)) {
        if (torneios.has(from)) {
            return reply(`⚠️ Já existe um jogo de *${torneios.get(from).tipo.toUpperCase()}* ativo aqui!\nUse *!resposta* para responder ou *!parar* (Admins/Hospedeiro).`);
        }
        torneios.set(from, { tipo: cmd, rodada: 0, atual: null, timer: null });
        await reply(`🚀 *JOGO DE ${cmd.toUpperCase()} INICIADO!*\n⭐ Cada acerto vale *+10 pontos*.\n🏆 O jogo termina quando alguém alcançar *100 pontos*!`);
        return lancarRodada(sock, from);
    }

    if (cmd === 'resposta' || cmd === 'r') {
        const t = torneios.get(from);
        if (!t || !t.atual) return reply('Nenhum jogo ativo no momento. Comece com *!quiz*, *!matematica*, *!charada* ou *!adivinha*.');
        if (!argTexto) return reply('Digite sua resposta! Ex: *!resposta b*');

        const palpite = norm(argTexto);
        const correta = norm(t.atual.resposta);
        const acertou = palpite === correta || (t.tipo === 'quiz' && norm(t.atual.exibicao).includes(palpite) && palpite.length >= 3);

        if (acertou) {
            clearTimeout(t.timer);
            db.placar[sender] = (db.placar[sender] || 0) + 10;
            salvarDB();
            const ptsAtual = db.placar[sender];

            if (ptsAtual >= 100) {
                const respFinal = t.atual.exibicao;
                torneios.delete(from);
                await finalizarPorCemPontos(sock, from, sender, respFinal);
                return true;
            }

            await sock.sendMessage(from, {
                text: `✅ *ACERTOU!*\n👤 *Jogador:* @${idUser}\n⭐ *Ganhou:* *+10 pontos* (Total: *${ptsAtual} / 100 pts*)\n\n⚡ _Mandando outra pergunta em 3 segundos..._`,
                mentions: [sender]
            }, { quoted: msg });

            setTimeout(() => lancarRodada(sock, from), 3000);
            return true;
        } else {
            return reply('❌ Resposta errada! Tente novamente antes dos 30s acabarem.');
        }
    }

    if (cmd === 'parar') {
        if (!torneios.has(from) && !partidasVelha.has(from)) return reply('Não há nenhum jogo rodando neste grupo.');
        if (!isAdmin && !isDono) return reply('🛡️ Apenas *Administradores* ou o *Hospedeiro* podem parar o jogo.');
        if (torneios.has(from)) {
            const t = torneios.get(from);
            clearTimeout(t.timer);
            torneios.delete(from);
        }
        partidasVelha.delete(from);
        return sock.sendMessage(from, { text: `🛑 *JOGO ENCERRADO* por @${idUser}!`, mentions: [sender] }, { quoted: msg });
    }

    if (cmd === 'velha') {
        const ctx = msg.message?.extendedTextMessage?.contextInfo;
        const adv = ctx?.mentionedJid?.at(0) || ctx?.participant;
        if (!adv || adv === sender) return reply('🎮 *COMO JOGAR JOGO DA VELHA:*\nMarque um adversário! Ex: *!velha @amigo*');
        const tab = ['1️⃣','2️⃣','3️⃣','4️⃣','5️⃣','6️⃣','7️⃣','8️⃣','9️⃣'];
        partidasVelha.set(from, { p1: sender, p2: adv, vez: sender, tab });
        const desenhar = (b) => `${b} | ${b} | ${b}\n${b} | ${b} | ${b}\n${b} | ${b} | ${b}`;
        return sock.sendMessage(from, {
            text: `⭕❌ *JOGO DA VELHA INICIADO!*\n\n❌ @${idUser} 🆚 ⭕ @${adv.split('@').at(0)}\n\n${desenhar(tab)}\n\n👉 *Vez de:* @${idUser}\n💡 _Digite *!jogar 5* (escolha um número de 1 a 9)_`,
            mentions: [sender, adv]
        }, { quoted: msg });
    }

    if (cmd === 'jogar') {
        const v = partidasVelha.get(from);
        if (!v) return reply('Nenhuma partida de Jogo da Velha ativa. Comece com *!velha @amigo*');
        if (sender !== v.vez) return reply('⏳ Aguarde a vez do outro jogador!');
        const pos = parseInt(partes.at(0), 10) - 1;
        if (isNaN(pos) || pos < 0 || pos > 8 || v.tab[pos] === '❌' || v.tab[pos] === '⭕') {
            return reply('Escolha uma casa livre de *1 a 9*! Ex: *!jogar 5*');
        }
        const simb = sender === v.p1 ? '❌' : '⭕';
        v.tab[pos] = simb;
        const linhas = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
        const venceu = linhas.some(([a,b,c]) => v.tab[a] === simb && v.tab[b] === simb && v.tab[c] === simb);
        const desenhar = (b) => `${b} | ${b} | ${b}\n${b} | ${b} | ${b}\n${b} | ${b} | ${b}`;

        if (venceu) {
            partidasVelha.delete(from);
            db.placar[sender] = (db.placar[sender] || 0) + 10;
            salvarDB();
            const ptsAtual = db.placar[sender];
            if (ptsAtual >= 100) {
                await finalizarPorCemPontos(sock, from, sender, 'Vitória no Jogo da Velha');
                return true;
            }
            return sock.sendMessage(from, {
