const { configBot } = require('./config');

const jogosVelha = new Map();
const numsEmoji = ['1️⃣', '2️⃣', '3️⃣', '4️⃣', '5️⃣', '6️⃣', '7️⃣', '8️⃣', '9️⃣'];

function renderBoard(board) {
    const c = board.map((v, i) => v ? v : numsEmoji.at(i));
    return `${c.at(0)}┃${c.at(1)}┃${c.at(2)}\n━━╋━━╋━━\n${c.at(3)}┃${c.at(4)}┃${c.at(5)}\n━━╋━━╋━━\n${c.at(6)}┃${c.at(7)}┃${c.at(8)}`;
}

function checkWin(b) {
    const linhas = [,,,
,,,
,
    ];
    for (const [a, x, y] of linhas) {
        if (b.at(a) && b.at(a) === b.at(x) && b.at(a) === b.at(y)) return b.at(a);
    }
    if (b.every(cell => cell !== null)) return 'draw';
    return null;
}

async function gerenciarVelha(sock, msg, from, body, cmd, sender, mentionedJid, reply) {
    const p = configBot.prefixo;
    const game = jogosVelha.get(from);

    if (cmd === 'velha' || cmd === 'jogodavelha') {
        if (!from.endsWith('@g.us')) return reply('❌ O Jogo da Velha só funciona em grupos.');
        const alvo = mentionedJid.at(0);

        if (alvo && alvo !== sender) {
            const novoJogo = {
                status: 'playing',
                p1: sender,
                p2: alvo,
                turn: sender,
                symbols: { [sender]: '❌', [alvo]: '⭕' },
                board: Array(9).fill(null)
            };
            jogosVelha.set(from, novoJogo);
            let txt = `🎮 *JOGO DA VELHA INICIADO!*\n\n❌ @${sender.split('@').at(0)}\n⭕ @${alvo.split('@').at(0)}\n\n`;
            txt += renderBoard(novoJogo.board);
            txt += `\n\n> 🎯 Vez de @${sender.split('@').at(0)} (❌) — Digite um número de *1 a 9*!`;
            return sock.sendMessage(from, { text: txt, mentions: [sender, alvo] }, { quoted: msg });
        }

        jogosVelha.set(from, { status: 'waiting', p1: sender, p2: null });
        return sock.sendMessage(from, {
            text: `🎮 *JOGO DA VELHA!*\n@${sender.split('@').at(0)} abriu uma partida!\nDigite *${p}aceitar* para jogar contra ele (ou marque direto: *${p}velha @user*).`,
            mentions: [sender]
        }, { quoted: msg });
    }

    if (cmd === 'aceitar' && game && game.status === 'waiting') {
        if (sender === game.p1) return reply('⚠️ Você não pode jogar contra si mesmo!');
        game.status = 'playing';
        game.p2 = sender;
        game.turn = game.p1;
        game.symbols = { [game.p1]: '❌', [sender]: '⭕' };
        game.board = Array(9).fill(null);

        let txt = `🎮 *PARTIDA COMEÇOU!*\n\n❌ @${game.p1.split('@').at(0)}\n⭕ @${sender.split('@').at(0)}\n\n`;
        txt += renderBoard(game.board);
        txt += `\n\n> 🎯 Vez de @${game.p1.split('@').at(0)} (❌) — Digite um número de *1 a 9*!`;
        return sock.sendMessage(from, { text: txt, mentions: [game.p1, sender] }, { quoted: msg });
    }

    // Encerra com !parar ou !sairvelha
    if ((cmd === 'parar' || cmd === 'sairvelha') && game) {
        jogosVelha.delete(from);
        return reply('🛑 *Partida de Jogo da Velha encerrada!*');
    }

    if (game && game.status === 'playing') {
        const input = body.trim().replace(/[^1-9]/g, '');
        if (/^[1-9]$/.test(input) && body.trim().length <= 3) {
            if (sender !== game.p1 && sender !== game.p2) return null;

            if (sender !== game.turn) {
                return sock.sendMessage(from, { text: '⚠️ Não é a sua vez!' }, { quoted: msg });
            }

            const move = parseInt(input) - 1;
            if (game.board.at(move) !== null) {
                return sock.sendMessage(from, { text: '⚠️ Essa posição já está ocupada!' }, { quoted: msg });
            }

            game.board[move] = game.symbols[sender];
            const result = checkWin(game.board);

            if (result) {
                let txt = renderBoard(game.board) + '\n\n';
                if (result === 'draw') {
                    txt += '🤝 A partida terminou em empate!';
                } else {
                    txt += `🏆 @${sender.split('@').at(0)} venceu a partida de Jogo da Velha!`;
                }
                jogosVelha.delete(from);
                return sock.sendMessage(from, { text: txt, mentions: [sender] }, { quoted: msg });
            }

            game.turn = game.turn === game.p1 ? game.p2 : game.p1;
            let txt = renderBoard(game.board);
            txt += `\n\n> 🎯 Vez de @${game.turn.split('@').at(0)} (${game.symbols[game.turn]})`;
            return sock.sendMessage(from, { text: txt, mentions: [game.turn] }, { quoted: msg });
        }
    }

    return null;
}

module.exports = { gerenciarVelha };
