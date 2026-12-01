const { db, salvarDB } = require('./database');
const salas = new Map(), velhas = new Map();

const emojisMM = [
    { e: '🔥', n: ['fogo','chama'] }, { e: '⚡', n: ['raio','relampago'] }, { e: '💀', n: ['caveira'] }, { e: '🎯', n: ['alvo'] },
    { e: '💣', n: ['bomba'] }, { e: '👑', n: ['coroa'] }, { e: '🐉', n: ['dragao'] }, { e: '🦁', n: ['leao'] },
    { e: '🚀', n: ['foguete'] }, { e: '💎', n: ['diamante'] }, { e: '🎲', n: ['dado'] }, { e: '🏆', n: ['trofeu'] },
    { e: '🐺', n: ['lobo'] }, { e: '🐍', n: ['cobra'] }, { e: '🦅', n: ['aguia'] }, { e: '🍎', n: ['maca'] },
    { e: '🍌', n: ['banana'] }, { e: '⚽', n: ['bola','futebol'] }, { e: '🔑', n: ['chave'] }, { e: '👻', n: ['fantasma'] },
    { e: '🤖', n: ['robo'] }, { e: '🦈', n: ['tubarao'] }, { e: '🦋', n: ['borboleta'] }, { e: '🌋', n: ['vulcao'] },
    { e: '🌵', n: ['cacto'] }, { e: '🐢', n: ['tartaruga'] }, { e: '⏰', n: ['relogio'] }, { e: '🐯', n: ['tigre'] },
    { e: '🐘', n: ['elefante'] }, { e: '🦒', n: ['girafa'] }, { e: '🦓', n: ['zebra'] }, { e: '🐊', n: ['crocodilo','jacare'] },
    { e: '🐬', n: ['golfinho'] }, { e: '🐙', n: ['polvo'] }, { e: '🐝', n: ['abelha'] }, { e: '🕷️', n: ['aranha'] },
    { e: '🦂', n: ['escorpiao'] }, { e: '🦄', n: ['unicornio'] }, { e: '🐧', n: ['pinguim'] }, { e: '🦉', n: ['coruja'] },
    { e: '🍉', n: ['melancia'] }, { e: '🍓', n: ['morango'] }, { e: '🍍', n: ['abacaxi','ananas'] }, { e: '🍕', n: ['pizza'] },
    { e: '🍔', n: ['hamburguer'] }, { e: '🎸', n: ['guitarra','violao'] }, { e: '🎧', n: ['fone'] }, { e: '📸', n: ['camera'] },
    { e: '💡', n: ['lampada'] }, { e: '🧲', n: ['ima'] }, { e: '⚓', n: ['ancora'] }, { e: '✈️', n: ['aviao'] },
    { e: '🚁', n: ['helicoptero'] }, { e: '🚗', n: ['carro'] }, { e: '🚲', n: ['bicicleta'] }, { e: '🛸', n: ['ovni'] },
    { e: '🌈', n: ['arco-iris','arco iris'] }, { e: '❄️', n: ['neve','gelo'] }, { e: '☀️', n: ['sol'] }, { e: '🌙', n: ['lua'] }
];

const bancoQuiz = [
    { p: 'Capital de Angola?', op: ['Benguela', 'Luanda', 'Huambo', 'Lobito'], c: 1 },
    { p: 'Maior planeta do Sistema Solar?', op: ['Marte', 'Saturno', 'Júpiter', 'Terra'], c: 2 },
    { p: 'Moeda oficial de Angola?', op: ['Euro', 'Metical', 'Real', 'Kwanza'], c: 3 },
    { p: 'Segundos em 1 hora?', op: ['3600', '1800', '600', '7200'], c: 0 },
    { p: 'Maior oceano da Terra?', op: ['Atlântico', 'Índico', 'Pacífico', 'Ártico'], c: 2 },
    { p: 'Quem pintou a Mona Lisa?', op: ['Picasso', 'Van Gogh', 'Michelangelo', 'Leonardo da Vinci'], c: 3 },
    { p: 'Animal terrestre mais rápido?', op: ['Guepardo', 'Leão', 'Cavalo', 'Antílope'], c: 0 },
    { p: 'Em que continente fica o Egito?', op: ['Ásia', 'África', 'Europa', 'América'], c: 1 },
    { p: 'Gás mais abundante na atmosfera?', op: ['Oxigênio', 'Carbônico', 'Nitrogênio', 'Hélio'], c: 2 },
    { p: 'Quantos lados tem um hexágono?', op: ['5', '7', '8', '6'], c: 3 },
    { p: 'Rio mais extenso de África?', op: ['Rio Nilo', 'Rio Congo', 'Rio Kwanza', 'Rio Zambeze'], c: 0 },
    { p: 'País com mais Copas do Mundo?', op: ['Alemanha', 'Brasil', 'Argentina', 'Itália'], c: 1 },
    { p: 'Dias em um ano bissexto?', op: ['364', '365', '367', '366'], c: 3 },
    { p: 'Montanha mais alta do mundo?', op: ['Monte Everest', 'Kilimanjaro', 'Monte Branco', 'Aconcágua'], c: 0 },
    { p: 'Órgão que bombeia sangue?', op: ['Pulmão', 'Coração', 'Fígado', 'Rim'], c: 1 },
    { p: 'Ano da independência de Angola?', op: ['1970', '1980', '1965', '1975'], c: 3 },
    { p: 'Menor país do mundo?', op: ['Vaticano', 'Mônaco', 'San Marino', 'Malta'], c: 0 },
    { p: 'Planetas no Sistema Solar?', op: ['7', '8', '9', '10'], c: 1 },
    { p: 'Província das Quedas de Kalandula?', op: ['Huíla', 'Malanje', 'Cabinda', 'Uíge'], c: 1 },
    { p: 'Jogadores por time em campo?', op: ['9', '10', '11', '12'], c: 2 }
];

const charadas = [
    { p: 'Cai em pé e corre deitado?', r: 'chuva' }, { p: 'Tem dentes mas não morde?', r: 'pente' },
    { p: 'Quanto mais se tira, maior fica?', r: 'buraco' }, { p: 'Tem capa mas não lê?', r: 'livro' },
    { p: 'Anda com os pés na cabeça?', r: 'piolho' }, { p: 'Tem pescoço mas não tem cabeça?', r: 'garrafa' }
];

const numId = (j) => String(j || '').split('@').at(0).split(':').at(0);
const norm = (t) => String(t || '').toLowerCase().normalize('NFD').split('').filter(c => c.charCodeAt(0) < 768 || c.charCodeAt(0) > 879).join('').trim();
const tabTxt = (b) => `${b.at(0)} | ${b.at(1)} | ${b.at(2)}\n${b.at(3)} | ${b.at(4)} | ${b.at(5)}\n${b.at(6)} | ${b.at(7)} | ${b.at(8)}`;

function winVelha(b, s) {
    return (b.at(0)===s&&b.at(1)===s&&b.at(2)===s)||(b.at(3)===s&&b.at(4)===s&&b.at(5)===s)||(b.at(6)===s&&b.at(7)===s&&b.at(8)===s)||
           (b.at(0)===s&&b.at(3)===s&&b.at(6)===s)||(b.at(1)===s&&b.at(4)===s&&b.at(7)===s)||(b.at(2)===s&&b.at(5)===s&&b.at(8)===s)||
           (b.at(0)===s&&b.at(4)===s&&b.at(8)===s)||(b.at(2)===s&&b.at(4)===s&&b.at(6)===s);
}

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
}
module.exports = { gerenciarJogos };
