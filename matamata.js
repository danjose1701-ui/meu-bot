const { configBot } = require('./config');

const salas = new Map();

const listaEmojis = [
    { emoji: "🐶", nomes: ["cachorro", "cao"] },
    { emoji: "🐱", nomes: ["gato"] },
    { emoji: "🦁", nomes: ["leao"] },
    { emoji: "🐯", nomes: ["tigre"] },
    { emoji: "🐘", nomes: ["elefante"] },
    { emoji: "🦒", nomes: ["girafa"] },
    { emoji: "🐒", nomes: ["macaco"] },
    { emoji: "🐍", nomes: ["cobra", "serpente"] },
    { emoji: "🐢", nomes: ["tartaruga", "cagado"] },
    { emoji: "🦈", nomes: ["tubarao"] },
    { emoji: "🐬", nomes: ["golfinho"] },
    { emoji: "🦅", nomes: ["aguia", "gaviao"] },
    { emoji: "🦉", nomes: ["coruja"] },
    { emoji: "🐝", nomes: ["abelha"] },
    { emoji: "🦋", nomes: ["borboleta"] },
    { emoji: "🍎", nomes: ["maca"] },
    { emoji: "🍌", nomes: ["banana"] },
    { emoji: "🍉", nomes: ["melancia"] },
    { emoji: "🍇", nomes: ["uva", "uvas"] },
    { emoji: "🍓", nomes: ["morango"] },
    { emoji: "🍍", nomes: ["abacaxi", "ananas"] },
    { emoji: "🥑", nomes: ["abacate"] },
    { emoji: "🍕", nomes: ["pizza"] },
    { emoji: "🍔", nomes: ["hamburguer", "hamburger", "sanduiche"] },
    { emoji: "🍟", nomes: ["batata", "batata frita"] },
    { emoji: "⚽", nomes: ["bola", "futebol"] },
    { emoji: "🏀", nomes: ["basquete"] },
    { emoji: "🎸", nomes: ["guitarra", "violao"] },
    { emoji: "📱", nomes: ["telefone", "celular", "telemovel"] },
    { emoji: "💻", nomes: ["computador", "notebook", "pc"] },
    { emoji: "🚗", nomes: ["carro", "automovel"] },
    { emoji: "✈️", nomes: ["aviao"] },
    { emoji: "🚀", nomes: ["foguete"] },
    { emoji: "🚢", nomes: ["navio", "barco"] },
    { emoji: "🚲", nomes: ["bicicleta", "bike"] },
    { emoji: "⏰", nomes: ["relogio", "despertador"] },
    { emoji: "🔑", nomes: ["chave"] },
    { emoji: "👑", nomes: ["coroa"] },
    { emoji: "💎", nomes: ["diamante", "joia"] },
    { emoji: "🔥", nomes: ["fogo", "chama"] },
    { emoji: "🌈", nomes: ["arco iris", "arco-iris"] },
    { emoji: "⚡", nomes: ["raio", "relampago"] }
];

const norm = (t) => t.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

function enviarProximaRodada(sock, from, sala) {
    if (sala.vivos.length === 1) {
        const campeao = sala.vivos.at(0);
        salas.delete(from);
        return sock.sendMessage(from, {
            text: `🏆🎉 *FIM DO MATA-MATA!* 🎉🏆\n\n👑 *GRANDE CAMPEÃO:* @${campeao.split('@').at(0)}!\nParabéns pela vitória!`,
            mentions: [campeao]
        });
    }

    const item = listaEmojis.at(Math.floor(Math.random() * listaEmojis.length));
    sala.emojiAtual = item;
    sala.aguardandoMorte = null;

    const vivosTxt = sala.vivos.map((v, i) => `${i + 1}. @${v.split('@').at(0)}`).join('\n');
    return sock.sendMessage(from, {
        text: `⚔️ *NOVA RODADA DO MATA-MATA!* ⚔️\n\n👀 *Escreva o nome deste emoji rápido no chat:*\n\n👉  ${item.emoji}  👈\n\n👥 *Sobreviventes (${sala.vivos.length}):*\n${vivosTxt}`,
        mentions: sala.vivos
    });
}

async function gerenciarMataMata(sock, msg, from, texto, cmd, partes, sender, isAdmin, mentionedJid, ctx, reply) {
    const p = configBot.prefixo;
    const sala = salas.get(from);

    // 1. Abrir inscrição (!matamata)
    if (cmd === 'matamata') {
        if (!from.endsWith('@g.us')) return reply('❌ O Mata-Mata só funciona em grupos.');
        salas.set(from, { estado: 'inscricao', vivos: [], emojiAtual: null, aguardandoMorte: null });
        return reply(`⚔️ *TORNEIO MATA-MATA ABERTO!* ⚔️\n\n✋ Digite *${p}up* para entrar no jogo!\n▶️ Quando todos entrarem, um administrador digita *${p}comecar*.`);
    }

    // 2. Entrar no jogo (!up)
    if (cmd === 'up') {
        if (!sala || sala.estado !== 'inscricao') return reply(`⚠️ Nenhuma inscrição aberta. Use *${p}matamata* primeiro.`);
        if (sala.vivos.includes(sender)) return reply('✅ Você já está inscrito no Mata-Mata!');
        sala.vivos.push(sender);
        return sock.sendMessage(from, {
            text: `✋ @${sender.split('@').at(0)} entrou no Mata-Mata! *(Total: ${sala.vivos.length} jogadores)*`,
            mentions: [sender]
        }, { quoted: msg });
    }

    // 3. Admin inicia (!comecar)
    if (cmd === 'comecar') {
        if (!sala || sala.estado !== 'inscricao') return reply(`⚠️ Use *${p}matamata* para abrir uma partida.`);
        if (!isAdmin) return reply('❌ Apenas um administrador pode iniciar com *' + p + 'comecar*.');
        if (sala.vivos.length < 2) return reply('⚠️ Precisa de pelo menos *2 jogadores* inscritos com *' + p + 'up*!');
        sala.estado = 'jogando';
        await enviarProximaRodada(sock, from, sala);
        return true;
    }

    // 4. Matar jogador (!matar @user ou !matar numero)
    if (cmd === 'matar') {
        if (!sala || sala.estado !== 'jogando') return null;
        if (sala.aguardandoMorte !== sender) return reply('⚠️ Só quem acertou o emoji da rodada pode usar *' + p + 'matar*!');

        let alvo = mentionedJid.at(0) || ctx?.participant;
        const idx = parseInt(partes.at(0)) - 1;
        if (!alvo && !isNaN(idx) && sala.vivos.at(idx)) alvo = sala.vivos.at(idx);

        if (!alvo || !sala.vivos.includes(alvo)) return reply('⚠️ Marca um sobrevivente válido ou usa o número dele na lista. Ex: *' + p + 'matar @user*');
        if (alvo === sender) return reply('😅 Você não pode eliminar a si mesmo!');

        sala.vivos = sala.vivos.filter(v => v !== alvo);
        await sock.sendMessage(from, {
            text: `💀 *ELIMINADO!* @${sender.split('@').at(0)} matou @${alvo.split('@').at(0)} na partida!`,
            mentions: [sender, alvo]
        });

        await enviarProximaRodada(sock, from, sala);
        return true;
    }

    // 5. Verificar resposta digitada no chat durante o jogo
    if (sala && sala.estado === 'jogando' && !sala.aguardandoMorte && sala.emojiAtual && !texto.startsWith(p)) {
        if (!sala.vivos.includes(sender)) return null;
        const chute = norm(texto);
        if (sala.emojiAtual.nomes.includes(chute)) {
            sala.aguardandoMorte = sender;
            const vivosTxt = sala.vivos.map((v, i) => `${i + 1}. @${v.split('@').at(0)}`).join('\n');
            await sock.sendMessage(from, {
                text: `🎯 *ACERTOU!* @${sender.split('@').at(0)} acertou (${sala.emojiAtual.emoji})!\n\n🔪 Agora usa *${p}matar @user* (ou *${p}matar número*) para eliminar alguém:\n\n${vivosTxt}`,
                mentions: sala.vivos
            }, { quoted: msg });
            return true;
        }
    }

    return null;
}

module.exports = { gerenciarMataMata };
