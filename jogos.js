const { db, salvarDB } = require('./database');
const salas = new Map();
const velhas = new Map();

const emojisMM = [
    { e: '🔥', n: ['fogo','chama'] }, { e: '⚡', n: ['raio','relampago'] }, { e: '💀', n: ['caveira','cranio'] },
    { e: '🎯', n: ['alvo','dardo'] }, { e: '💣', n: ['bomba'] }, { e: '👑', n: ['coroa'] }, { e: '🐉', n: ['dragao'] },
    { e: '🦁', n: ['leao'] }, { e: '🚀', n: ['foguete'] }, { e: '💎', n: ['diamante','joia'] }, { e: '🎲', n: ['dado'] },
    { e: '🏆', n: ['trofeu','taca'] }, { e: '🐺', n: ['lobo'] }, { e: '🐍', n: ['cobra','serpente'] }, { e: '🦅', n: ['aguia'] },
    { e: '🍎', n: ['maca'] }, { e: '🍌', n: ['banana'] }, { e: '⚽', n: ['bola','futebol'] }, { e: '🔑', n: ['chave'] },
    { e: '👻', n: ['fantasma'] }, { e: '🤖', n: ['robo'] }, { e: '🦈', n: ['tubarao'] }, { e: '🦋', n: ['borboleta'] },
    { e: '🌋', n: ['vulcao'] }, { e: '🌵', n: ['cacto'] }, { e: '🐢', n: ['tartaruga'] }, { e: '⏰', n: ['relogio'] },
    { e: '🐯', n: ['tigre'] }, { e: '🐘', n: ['elefante'] }, { e: '🦒', n: ['girafa'] }, { e: '🦓', n: ['zebra'] },
    { e: '🐊', n: ['crocodilo','jacare'] }, { e: '🐬', n: ['golfinho'] }, { e: '🐙', n: ['polvo'] }, { e: '🐝', n: ['abelha'] },
    { e: '🕷️', n: ['aranha'] }, { e: '🦂', n: ['escorpiao'] }, { e: '🦄', n: ['unicornio'] }, { e: '🐧', n: ['pinguim'] },
    { e: '🦉', n: ['coruja'] }, { e: '🍉', n: ['melancia'] }, { e: '🍓', n: ['morango'] }, { e: '🍍', n: ['abacaxi','ananas'] },
    { e: '🍕', n: ['pizza'] }, { e: '🍔', n: ['hamburguer','sandes'] }, { e: '🎸', n: ['guitarra','violao'] }, { e: '🎧', n: ['fone','auscultadores'] },
    { e: '📸', n: ['camera','maquina'] }, { e: '💡', n: ['lampada','ideia'] }, { e: '🧲', n: ['ima'] }, { e: '⚓', n: ['ancora'] },
    { e: '✈️', n: ['aviao'] }, { e: '🚁', n: ['helicoptero'] }, { e: '🚗', n: ['carro','automovel'] }, { e: '🚲', n: ['bicicleta'] },
    { e: '🛸', n: ['ovni','disco voador'] }, { e: '🌈', n: ['arco-iris','arco iris'] }, { e: '❄️', n: ['floco de neve','neve','gelo'] },
    { e: '☀️', n: ['sol'] }, { e: '🌙', n: ['lua'] }
];

const bancoQuiz = [
    { p: 'Qual é a capital de Angola?', op: ['Benguela', 'Luanda', 'Huambo', 'Lobito'], c: 1 },
    { p: 'Qual é o maior planeta do Sistema Solar?', op: ['Marte', 'Saturno', 'Júpiter', 'Terra'], c: 2 },
    { p: 'Qual é a moeda oficial de Angola?', op: ['Euro', 'Metical', 'Real', 'Kwanza'], c: 3 },
    { p: 'Quantos segundos tem 1 hora?', op: ['3600', '1800', '600', '7200'], c: 0 },
    { p: 'Qual é o maior oceano da Terra?', op: ['Atlântico', 'Índico', 'Pacífico', 'Ártico'], c: 2 },
    { p: 'Quem pintou a Mona Lisa?', op: ['Picasso', 'Van Gogh', 'Michelangelo', 'Leonardo da Vinci'], c: 3 },
    { p: 'Qual o animal terrestre mais rápido do mundo?', op: ['Guepardo', 'Leão', 'Cavalo', 'Antílope'], c: 0 },
    { p: 'Em que continente fica o Egito?', op: ['Ásia', 'África', 'Europa', 'América'], c: 1 },
    { p: 'Qual é o gás mais abundante na atmosfera?', op: ['Oxigênio', 'Gás Carbônico', 'Nitrogênio', 'Hélio'], c: 2 },
    { p: 'Quantos lados tem um hexágono?', op: ['5', '7', '8', '6'], c: 3 },
    { p: 'Qual é o rio mais extenso de África?', op: ['Rio Nilo', 'Rio Congo', 'Rio Kwanza', 'Rio Zambeze'], c: 0 },
    { p: 'Qual país ganhou mais Copas do Mundo?', op: ['Alemanha', 'Brasil', 'Argentina', 'Itália'], c: 1 },
    { p: 'Qual o símbolo químico do Oxigênio?', op: ['Ouro', 'Ósmio', 'Oxigênio (O)', 'Prata'], c: 2 },
    { p: 'Quantos dias tem um ano bissexto?', op: ['364', '365', '367', '366'], c: 3 },
    { p: 'Qual é a montanha mais alta do mundo?', op: ['Monte Everest', 'Kilimanjaro', 'Monte Branco', 'Aconcágua'], c: 0 },
    { p: 'Qual órgão bombeia o sangue no corpo humano?', op: ['Pulmão', 'Coração', 'Fígado', 'Rim'], c: 1 },
    { p: 'Qual a velocidade da luz no vácuo?', op: ['150.000 km/s', '30.000 km/s', '300.000 km/s', '3.000 km/s'], c: 2 },
    { p: 'Em que ano Angola ficou independente?', op: ['1970', '1980', '1965', '1975'], c: 3 },
    { p: 'Qual é o menor país do mundo?', op: ['Vaticano', 'Mônaco', 'San Marino', 'Malta'], c: 0 },
    { p: 'Quantos planetas existem no Sistema Solar?', op: ['7', '8', '9', '10'], c: 1 },
    { p: 'Qual província tem as Quedas de Kalandula?', op: ['Huíla', 'Malanje', 'Cabinda', 'Uíge'], c: 1 },
    { p: 'Quantos jogadores tem um time de futebol?', op: ['9', '10', '11', '12'], c: 2 }
];

const charadas = [
    { p: 'O que cai em pé e corre deitado?', r: 'chuva' }, { p: 'O que tem dentes mas não morde?', r: 'pente' },
    { p: 'Quanto mais se tira, maior fica?', r: 'buraco' }, { p: 'O que tem capa mas não lê?', r: 'livro' },
    { p: 'O que anda com os pés na cabeça?', r: 'piolho' }, { p: 'O que tem pescoço mas não tem cabeça?', r: 'garrafa' },
    { p: 'O que sobe quando a chuva desce?', r: 'guarda-chuva' }, { p: 'O que quanto mais seca, mais molhada fica?', r: 'toalha' }
];

const numId = (j) => String(j || '').split('@').at(0).split(':').at(0);
const norm = (t) => String(t || '').toLowerCase().normalize('NFD').split('').filter(c => c.charCodeAt(0) < 768 || c.charCodeAt(0) > 879).join('').trim();
const tabTxt = (b) => `${b} | ${b} | ${b}\n${b} | ${b} | ${b}\n${b} | ${b} | ${b}`;
const winVelha = (b, s) => (b===s&&b===s&&b===s)||(b===s&&b===s&&b===s)||(b===s&&b===s&&b===s)||(b===s&&b===s&&b===s)||(b===s&&b===s&&b===s)||(b===s&&b===s&&b===s)||(b===s&&b===s&&b===s)||(b===s&&b===s&&b===s);

function montarPerguntaQuiz(s) {
    if (!s.usadas) s.usadas = [];
    if (s.usadas.length >= bancoQuiz.length) s.usadas = [];
    let idx;
    do { idx = Math.floor(Math.random() * bancoQuiz.length); } while (s.usadas.includes(idx));
    s.usadas.push(idx);
    const q = bancoQuiz[idx], textoCerta = q.op[q.c];
    const emb = [...q.op].sort(() => Math.random() - 0.5), letras = ['a', 'b', 'c', 'd'];
    return { p: `${q.p}\n\nA) ${emb}\nB) ${emb}\nC) ${emb}\nD) ${emb}`, r: letras[emb.indexOf(textoCerta)], rTexto: norm(textoCerta) };
}

async function enviarRodadaSala(sock, from) {
    const s = salas.get(from);
    if (!s) return;
    clearTimeout(s.timer);
    if (s.tipo === 'matamata') {
        if (!s.emojisUsados) s.emojisUsados = [];
        if (s.emojisUsados.length >= emojisMM.length) s.emojisUsados = [];
        let idx;
        do { idx = Math.floor(Math.random() * emojisMM.length); } while (s.emojisUsados.includes(idx));
        s.emojisUsados.push(idx);
        const item = emojisMM[idx]; s.atual = item; s.atirador = null;
        const vivos = [...s.jogadores.entries()].filter(([, v]) => v > 0);
        const lista = vivos.map(([j, v]) => `➣ @${numId(j)} (${'❤️'.repeat(v)})`).join('\n');
        return sock.sendMessage(from, { text: `⚔️ *RODADA MATA-MATA!*\n\n❓ *QUAL É O NOME DESTE EMOJI?*\n\n👉  ${item.e}  👈\n\n_Responda com: *!resposta nome_do_emoji*_\n\n👥 *SOBREVIVENTES:*\n${lista}`, mentions: vivos.map(([j]) => j) });
    }
    if (s.tipo === 'matematica') {
        const a = Math.floor(Math.random() * 50) + 10, b = Math.floor(Math.random() * 30) + 5, c = a + b;
        const opts = [c, c + 4, c - 3, c + 9].sort(() => Math.random() - 0.5), letras = ['a', 'b', 'c', 'd'];
        s.atual = { p: `Quanto é *${a} + ${b}*?\n\nA) ${opts}\nB) ${opts}\nC) ${opts}\nD) ${opts}`, r: letras[opts.indexOf(c)], rTexto: String(c) };
    } else if (s.tipo === 'charada') {
        const ch = charadas[Math.floor(Math.random() * charadas.length)];
        s.atual = { p: ch.p, r: norm(ch.r), rTexto: norm(ch.r) };
    } else { s.atual = montarPerguntaQuiz(s); }
    await sock.sendMessage(from, { text: `🎮 *${s.tipo.toUpperCase()} (30s | +10 pts | Meta: 100)*\n\n❓ ${s.atual.p}\n\n_Responda com: *!resposta letra_ou_texto*_` }).catch(() => {});
    s.timer = setTimeout(() => { if (salas.has(from) && salas.get(from).fase === 'jogando') enviarRodadaSala(sock, from); }, 30000);
}

async function gerenciarJogos(sock, msg, from, cmd, partes, argTexto, sender, isAdmin, isDono, reply) {
    if (!db.placar) db.placar = {};
    const idUser = numId(sender);

    if (['matamata', 'quiz', 'matematica', 'charada'].includes(cmd)) {
        if (!from.endsWith('@g.us')) return reply(`Use *!${cmd}* dentro de um grupo!`);
        salas.set(from, { tipo: cmd, fase: 'inscricao', jogadores: new Map(), atual: null, atirador: null, timer: null, usadas: [], emojisUsados: [] });
        return reply(`🎮🔥 *SALA DE ${cmd.toUpperCase()} ABERTA!* 🔥🎮\n\n📝 Digite *!up* para entrar${cmd === 'matamata' ? ' (4 vidas ❤️❤️❤️❤️)' : ''}.\n👑 *ADM/Dono:* digite *!comecar* para iniciar!`);
    }
    if (cmd === 'up') {
        const s = salas.get(from);
        if (!s || s.fase !== 'inscricao') return reply('Nenhuma inscrição aberta! Abra com *!matamata* ou *!quiz*.');
        if (s.jogadores.has(sender)) return reply('Você já está inscrito(a)!');
        s.jogadores.set(sender, 4);
        const lista = [...s.jogadores.keys()].map(j => `➣ @${numId(j)}${s.tipo === 'matamata' ? ' (❤️❤️❤️❤️)' : ''}`).join('\n');
        return sock.sendMessage(from, { text: `✅ @${idUser} entrou no *${s.tipo.toUpperCase()}*!\n\n👥 *INSCRITOS (${s.jogadores.size}):*\n${lista}\n\n_ADM/Dono: digite *!comecar*_`, mentions: [...s.jogadores.keys()] });
    }
    if (cmd === 'comecar') {
        const s = salas.get(from);
        if (!s || s.fase !== 'inscricao') return reply('Abra uma sala primeiro com *!matamata* ou *!quiz*!');
        if (!isAdmin && !isDono) return reply('🛡️ Apenas *Admins* ou *Dono* podem iniciar!');
        if (s.jogadores.size < 2) return reply('Precisa de pelo menos *2 inscritos* (*!up*)!');
        s.fase = 'jogando'; await enviarRodadaSala(sock, from); return true;
    }
    if (cmd === 'resposta' || cmd === 'r') {
        const s = salas.get(from);
        if (!s || s.fase !== 'jogando' || !s.atual) return reply('Nenhum jogo rodando! Inicie com *!matamata* ou *!quiz* -> *!up* -> *!comecar*.');
        if (!s.jogadores.has(sender)) return reply('⚠️ Você não entrou nesta partida!');
        const palpite = norm(argTexto);
        }
module.exports = { gerenciarJogos };

