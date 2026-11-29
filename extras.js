const { configBot } = require('./config');
const { db, salvarDB } = require('./database');

const partidas = new Map();
const quizEnquetes = new Map();
const limparPartidas = () => { partidas.clear(); quizEnquetes.clear(); };

const perguntasQuiz = [
    { q: 'Qual é a capital de Angola?', ops: ['Benguela', 'Luanda', 'Huambo', 'Lubango'], certa: 'b' },
    { q: 'Qual é o maior oceano da Terra?', ops: ['Atlântico', 'Índico', 'Pacífico', 'Ártico'], certa: 'c' },
    { q: 'Quantos jogadores cada equipa tem em campo no futebol?', ops: ['10', '11', '12', '9'], certa: 'b' },
    { q: 'Qual planeta é conhecido como Planeta Vermelho?', ops: ['Vénus', 'Júpiter', 'Marte', 'Saturno'], certa: 'c' },
    { q: 'Em que ano Angola conquistou a independência?', ops: ['1970', '1974', '1975', '1980'], certa: 'c' },
    { q: 'Qual é a moeda oficial de Angola?', ops: ['Metical', 'Kwanza', 'Rand', 'Euro'], certa: 'b' },
    { q: 'Qual é o maior país do mundo em território?', ops: ['China', 'Estados Unidos', 'Canadá', 'Rússia'], certa: 'd' },
    { q: 'Quantos minutos tem uma hora e meia?', ops: ['60', '75', '90', '120'], certa: 'c' }
];

const charadas = [
    { q: 'O que é, o que é: cai em pé e corre deitado?', r: 'chuva' },
    { q: 'O que é, o que é: tem dentes mas não morde?', r: 'pente' },
    { q: 'O que é, o que é: quanto mais se tira, maior fica?', r: 'buraco' }
];

const palavrasForca = ['angola', 'luanda', 'kuduro', 'whatsapp', 'computador', 'futebol', 'diamante'];

const piadas = [
    'Por que o livro de matemática se suicidou? Porque tinha muitos problemas! 📚😂',
    'O que o zero disse para o oito? Belo cinto! 🎱😄',
    'Qual é o cúmulo da rapidez? Trancar uma gaveta e jogar a chave lá dentro! 🔑🤣'
];

async function executarExtras(sock, from, msg, cmd, partes, argTexto, sender, mentionedJid, reply) {
    const p = configBot.prefixo;

    if (cmd === 'quiz') {
        const item = perguntasQuiz.at(Math.floor(Math.random() * perguntasQuiz.length));
        const letras = ['A', 'B', 'C', 'D'];
        const lista = item.ops.map((op, i) => `*${letras[i]})* ${op}`).join('\n');
        partidas.set(from, { tipo: 'quiz', resp: item.certa, textoCerto: `${item.certa.toUpperCase()}) ${item.ops['abcd'.indexOf(item.certa)]}` });
        return reply(`🧠 *QUIZ DE PERGUNTAS!*\n\n❓ ${item.q}\n\n${lista}\n\n👉 Digite *${p}resposta a*, *${p}resposta b*, *${p}resposta c* ou *${p}resposta d*`);
    }

    if (cmd === 'forca') {
        const pal = palavrasForca.at(Math.floor(Math.random() * palavrasForca.length));
        const oculta = pal.split('').map(() => '_').join(' ');
        partidas.set(from, { tipo: 'forca', resp: pal });
        return reply(`🪢 *JOGO DA FORCA!*\n\nPalavra (${pal.length} letras): *${oculta}*\n\n👉 Digite: *${p}resposta palavra*`);
    }

    if (cmd === 'charada') {
        const c = charadas.at(Math.floor(Math.random() * charadas.length));
        partidas.set(from, { tipo: 'charada', resp: c.r });
        return reply(`🤔 *CHARADA:*\n\n${c.q}\n\n👉 Digite: *${p}resposta sua_resposta*`);
    }

    if (cmd === 'matematica') {
        const a = Math.floor(Math.random() * 50) + 10;
        const b = Math.floor(Math.random() * 40) + 5;
        partidas.set(from, { tipo: 'mat', resp: String(a + b) });
        return reply(`🧮 *DESAFIO RÁPIDO:*\n\nQuanto é *${a} + ${b}*?\n\n👉 Digite: *${p}resposta número*`);
    }

    if (cmd === 'adivinha') {
        const num = Math.floor(Math.random() * 20) + 1;
        partidas.set(from, { tipo: 'adivinha', resp: String(num) });
        return reply(`🎯 *ADIVINHE O NÚMERO (1 a 20):*\n\n👉 Digite: *${p}resposta número*`);
    }

    if (cmd === 'resposta' || cmd === 'r') {
        const jogo = partidas.get(from);
        if (!jogo) return reply(`⚠️ Nenhum desafio ativo agora. Comece com *${p}quiz*!`);
        const chute = (argTexto || '').toLowerCase().trim();
        if (jogo.tipo === 'quiz' && !['a', 'b', 'c', 'd'].includes(chute)) {
            return reply(`⚠️ No Quiz, digite apenas a letra! Ex: *${p}resposta a*, *${p}resposta b*, *${p}resposta c* ou *${p}resposta d*`);
        }
        if (chute === jogo.resp) {
            partidas.delete(from);
            db.placar[sender] = (db.placar[sender] || 0) + 10;
            salvarDB();
            const detalhe = jogo.textoCerto ? `\n✅ *Alternativa correta:* ${jogo.textoCerto}` : '';
            return sock.sendMessage(from, { text: `🎉 *ACERTOU!* @${sender.split('@').at(0)} ganhou *+10 pontos*!${detalhe}`, mentions: [sender] }, { quoted: msg });
        }
        return reply('❌ Resposta errada! Tente outra opção.');
    }

    if (cmd === 'parar') { partidas.delete(from); return reply('🛑 *Jogo encerrado!*'); }

    if (cmd === 'rank') {
        const top = Object.entries(db.placar || {}).sort((a, b) => b.at(1) - a.at(1)).slice(0, 10);
        if (!top.length) return reply('🏆 Ainda ninguém pontuou.');
        return sock.sendMessage(from, {
            text: '🏆 *RANKING DE JOGADORES:*\n\n' + top.map(([jid, pts], i) => `${i + 1}º - @${jid.split('@').at(0)}: *${pts} pts*`).join('\n'),
            mentions: top.map(([jid]) => jid)
        }, { quoted: msg });
    }

    if (cmd === 'dado') return reply(`🎲 O dado caiu no número: *${Math.floor(Math.random() * 6) + 1}*`);
    if (cmd === 'moeda') return reply(`🪙 Resultado: *${Math.random() < 0.5 ? 'CARA' : 'COROA'}*`);
    if (cmd === 'ppt') {
        const esc = (partes.at(0) || '').toLowerCase();
        const ops = ['pedra', 'papel', 'tesoura'];
        if (!ops.includes(esc)) return reply(`⚠️ Ex: *${p}ppt pedra*`);
        const bot = ops.at(Math.floor(Math.random() * 3));
        const res = esc === bot ? '🤝 Empate!' : ((esc === 'pedra' && bot === 'tesoura') || (esc === 'papel' && bot === 'pedra') || (esc === 'tesoura' && bot === 'papel')) ? '🎉 Você venceu!' : '🤖 Eu venci!';
        return reply(`Você: *${esc}* | Bot: *${bot}*\n\n*${res}*`);
    }

    if (cmd === 'piada') return reply(`😂 *PIADA:*\n\n${piadas.at(Math.floor(Math.random() * piadas.length))}`);
    if (cmd === 'frase') return reply('✨ *"O sucesso é a soma de pequenos esforços repetidos dia após dia."*');
    if (cmd === 'sorte') return reply(`🍀 *Sua sorte hoje é de:* *${Math.floor(Math.random() * 101)}%*`);
    if (cmd === 'chance') return reply(`🔮 *Chance de ${argTexto || 'isso acontecer'}:* *${Math.floor(Math.random() * 101)}%*`);
    if (cmd === 'verdade') return reply('🔥 *VERDADE:* Qual foi a maior loucura que você já fez por alguém?');
    if (cmd === 'desafio') return reply('⚡ *DESAFIO:* Mande um áudio cantando o refrão da sua música favorita agora!');
    if (cmd === 'duelo') {
        const alvo = mentionedJid.at(0);
        if (!alvo) return reply(`⚠️ Marca alguém! Ex: *${p}duelo @user*`);
        const venc = Math.random() < 0.5 ? sender : alvo;
        return sock.sendMessage(from, { text: `⚔️ *DUELO:* @${sender.split('@').at(0)} 🆚 @${alvo.split('@').at(0)}\n\n🏆 *Vencedor:* @${venc.split('@').at(0)}!`, mentions: [sender, alvo] }, { quoted: msg });
    }

    return null;
}

module.exports = { executarExtras, limparPartidas, quizEnquetes };
