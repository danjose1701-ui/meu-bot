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
        principal: `${topo}\n╠══ ✦ *CENTRAL DE MENUS* ✦ ══╣\n║ 🛡️ ➣ *${p}menuadmin*\n║ 👥 ➣ *${p}menugrupo*\n║ 🎮 ➣ *${p}menujogo*\n║ 🎵 ➣ *${p}menuplay*\n║ 🛠️ ➣ *${p}menuferramentas*\n║ 💰 ➣ *${p}menueconomia*\n║ 🎭 ➣ *${p}menudiversao*\n║ ℹ️ ➣ *${p}menuinfo*\n║ 👑 ➣ *${p}menudono*${base}`,
        admin: `${topo}\n╠══ ✦ *MODERAÇÃO & SEGURANÇA* ✦ ══╣\n║ 🔗 ➣ *${p}antilink on/off*\n║ 🤬 ➣ *${p}antipalavrao on/off*\n║ 🔞 ➣ *${p}anti+18 on/off*\n║ 🚫 ➣ *${p}antisticker on/off*\n║ 📵 ➣ *${p}anticall on/off*\n║ 👋 ➣ *${p}bemvindo on/off*\n║ 🚪 ➣ *${p}despedida on/off*\n║ 🔨 ➣ *${p}ban @user*\n║ ➕ ➣ *${p}add 2449...*\n║ 👑 ➣ *${p}promover @user*\n║ 📉 ➣ *${p}rebaixar @user*\n║ ⚠️ ➣ *${p}warn @user*\n║ 🔇 ➣ *${p}mutar minutos*\n║ 🔓 ➣ *${p}abrir* / *${p}fechar*\n║ 🗑️ ➣ *${p}apagar*${base}`,
        grupo: `${topo}\n╠══ ✦ *GESTÃO DE GRUPO* ✦ ══╣\n║ 📢 ➣ *${p}todos*\n║ 📣 ➣ *${p}marcar texto*\n║ 📨 ➣ *${p}bcgeral texto*\n║ 🧹 ➣ *${p}limpachat*\n║ 🔗 ➣ *${p}linkgp* / *${p}resetlink*\n║ 📜 ➣ *${p}regras*\n║ 📊 ➣ *${p}infogp*${base}`,
        jogo: `${topo}\n╠══ ✦ *ARENA DE JOGOS (100 PTS)* ✦ ══╣\n║ ⚔️ ➣ *${p}matamata*\n║ ❓ ➣ *${p}quiz*\n║ ➗ ➣ *${p}matematica*\n║ 🧩 ➣ *${p}charada*\n║ 📝 ➣ *${p}up* / ▶️ *${p}comecar*\n║ 💡 ➣ *${p}resposta texto*\n║ 🔫 ➣ *${p}matar @user*\n║ ⭕ ➣ *${p}velha @amigo* / *${p}jogar 1..9*\n║ 🏆 ➣ *${p}rank* / *${p}parar*\n║ 🎲 ➣ *${p}dado* / *${p}moeda*${base}`,
        play: `${topo}\n╠══ ✦ *MÍDIA & STICKERS* ✦ ══╣\n║ 🖼️ ➣ *${p}s* (foto/vídeo em sticker)\n║ 📸 ➣ *${p}toimg* (sticker em foto)\n║ 🔊 ➣ *${p}tts texto* (texto em voz)${base}`,
        ferramentas: `${topo}\n╠══ ✦ *FERRAMENTAS & PESQUISA* ✦ ══╣\n║ 🤖 ➣ *${p}ia pergunta*\n║ 🌐 ➣ *${p}traduzir idioma texto*\n║ ☀️ ➣ *${p}clima cidade*\n║ 🧮 ➣ *${p}calcular conta*\n║ 📱 ➣ *${p}qr texto*${base}`,
        economia: `${topo}\n╠══ ✦ *ECONOMIA & BANCO* ✦ ══╣\n║ 💵 ➣ *${p}saldo*\n║ 🎁 ➣ *${p}diario*\n║ 💼 ➣ *${p}trabalhar*\n║ 💸 ➣ *${p}pix @user valor*\n║ 🎰 ➣ *${p}apostar valor*${base}`,
        diversao: `${topo}\n╠══ ✦ *DIVERSÃO & AUSÊNCIA* ✦ ══╣\n║ ✊ ➣ *${p}ppt pedra/papel/tesoura*\n║ 💤 ➣ *${p}afk motivo*${base}`,
        info: `${topo}\n╠══ ✦ *INFORMAÇÕES DO BOT* ✦ ══╣\n║ 🏓 ➣ *${p}ping*\n║ ℹ️ ➣ *${p}infbot*${base}`,
        dono: `${topo}\n╠══ ✦ *PAINEL DO HOSPEDEIRO & DONO* ✦ ══╣\n║ 🔒 ➣ *${p}privacidade on/off*\n║ 📋 ➣ *${p}listagrupo*\n║ ⛔ ➣ *${p}desativagp 1*\n║ ✅ ➣ *${p}ativagp 1*\n║ 📣 ➣ *${p}bcgeral texto*\n║ ✏️ ➣ *${p}setbemvindo texto*\n║ ✏️ ➣ *${p}setdespedida texto*\n║ 🖼️ ➣ *${p}setfotobot*\n║ ⚙️ ➣ *${p}setprefixo !*${base}`
    };
}

module.exports = { configBot, getMenus, getPrefixo, getFotoBot };
