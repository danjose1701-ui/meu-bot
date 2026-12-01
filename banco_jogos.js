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

module.exports = { emojisMM, bancoQuiz, charadas };
