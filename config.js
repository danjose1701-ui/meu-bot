const { db } = require('./database');

const configBot = {
    nome: 'Bot utilizado',
    prefixo: '!',
    donos: ['244952807887'],
    fotoBot: 'https://unsplash.com'
};

function getPrefixo() { return db.prefixo || configBot.prefixo; }
function getFotoBot() { return db.fotoBot || configBot.fotoBot; }

function getMenus() {
    const p = getPrefixo();
    const topo = `╔═══❖•ೋ° °ೋ•❖═══╗\n    ⚡ *${configBot.nome.toUpperCase()}* ⚡\n╚═══❖•ೋ° °ೋ•❖═══╝`;
    const base = `\n╠═════════════════════╣\n║ 👑 *Bot:* ${configBot.nome}\n║ 🔹 *Prefixo:* [ ${p} ]\n╚═════════════════════╝`;

    return {
        principal: `${topo}
╠══ ✦ *CENTRAL DE MENUS* ✦ ══╣
║ 🛡️ ➣ *${p}menuadmin*
║ 👥 ➣ *${p}menugrupo*
║ 🎮 ➣ *${p}menujogo*
║ 🎵 ➣ *${p}menuplay*
║ 🛠️ ➣ *${p}menuferramentas*
║ 💰 ➣ *${p}menueconomia*
║ 🎭 ➣ *${p}menudiversao*
║ ℹ️ ➣ *${p}menuinfo*
║ 👑 ➣ *${p}menudono*${base}`,

        admin: `${topo}
╠══ ✦ *MODERAÇÃO & SEGURANÇA* ✦ ══╣
║ 🔗 ➣ *${p}antilink on/off*
║ 🤬 ➣ *${p}antipalavrao on/off*
║ 🔞 ➣ *${p}anti+18 on/off*
║ 🚫 ➣ *${p}antisticker on/off*
║ 📵 ➣ *${p}anticall on/off*
║ 👋 ➣ *${p}bemvindo on/off*
║ 🚪 ➣ *${p}despedida on/off*
║ 🔨 ➣ *${p}ban @user*
║ ➕ ➣ *${p}add 2449...*
║ 👑 ➣ *${p}promover @user*
║ 📉 ➣ *${p}rebaixar @user*
║ ⚠️ ➣ *${p}warn @user*
║ 🔇 ➣ *${p}mutar minutos*
║ 🔓 ➣ *${p}abrir* / *${p}fechar*
║ 🗑️ ➣ *${p}apagar*${base}`,

        grupo: `${topo}
╠══ ✦ *GESTÃO DE GRUPO* ✦ ══╣
║ 📢 ➣ *${p}todos*
║ 📣 ➣ *${p}marcar texto*
║ 📨 ➣ *${p}bcgeral texto*
║ 🧹 ➣ *${p}limpachat*
║ 🔗 ➣ *${p}linkgp* / *${p}resetlink*
║ 📜 ➣ *${p}regras*
║ 📊 ➣ *${p}infogp*${base}`,

        jogo: `${topo}
╠══ ✦ *ARENA DE JOGOS (100 PTS)* ✦ ══╣
║ ⚔️ ➣ *${p}matamata*
║ ❓ ➣ *${p}quiz*
║ ➗ ➣ *${p}matematica*
║ 🧩 ➣ *${p}charada*
║ 📝 ➣ *${p}up* / ▶️ *${p}comecar*
║ 🔫 ➣ *${p}matar @user*
║ 💡 ➣ *${p}resposta texto*
║ ⭕ ➣ *${p}velha @amigo* / *${p}jogar 1..9*
║ 🏆 ➣ *${p}rank* / *${p}parar*
║ 🎲 ➣ *${p}dado* / *${p}moeda*${base}`,

        play: `${topo}
╠══ ✦ *MÍDIA & STICKERS* ✦ ══╣
║ 🖼️ ➣ *${p}s* (foto/vídeo em sticker)
║ 📸 ➣ *${p}toimg* (sticker em foto)
║ 🔊 ➣ *${p}tts texto* (texto em voz)${base}`,

        ferramentas: `${topo}
╠══ ✦ *FERRAMENTAS & PESQUISA* ✦ ══╣
║ 🤖 ➣ *${p}ia pergunta*
║ 🌐 ➣ *${p}traduzir idioma texto*
║ ☀️ ➣ *${p}clima cidade*
║ 🧮 ➣ *${p}calcular conta*
║ 📱 ➣ *${p}qr texto*${base}`,

        economia: `${topo}
╠══ ✦ *ECONOMIA & BANCO* ✦ ══╣
║ 💵 ➣ *${p}saldo*
║ 🎁 ➣ *${p}diario*
║ 💼 ➣ *${p}trabalhar*
║ 💸 ➣ *${p}pix @user valor*
║ 🎰 ➣ *${p}apostar valor*${base}`,

        diversao: `${topo}
╠══ ✦ *DIVERSÃO & AUSÊNCIA* ✦ ══╣
║ ✊ ➣ *${p}ppt pedra/papel/tesoura*
║ 💤 ➣ *${p}afk motivo*${base}`,

        info: `${topo}
╠══ ✦ *INFORMAÇÕES DO BOT* ✦ ══╣
║ 🏓 ➣ *${p}ping*
║ ℹ️ ➣ *${p}infbot*${base}`,

        dono: `${topo}
╠══ ✦ *PAINEL DO HOSPEDEIRO & DONO* ✦ ══╣
║ 🔒 ➣ *${p}privacidade on/off*
║ 📋 ➣ *${p}listagrupo*
║ ⛔ ➣ *${p}desativagp 1*
║ ✅ ➣ *${p}ativagp 1*
║ 📣 ➣ *${p}bcgeral texto*
║ ✏️ ➣ *${p}setbemvindo texto*
║ ✏️ ➣ *${p}setdespedida texto*
║ 🖼️ ➣ *${p}setfotobot* (responda foto)
║ ⚙️ ➣ *${p}setprefixo !*${base}`
    };
}

module.exports = { configBot, getMenus, getPrefixo, getFotoBot };
