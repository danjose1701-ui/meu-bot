const configBot = {
    nome: 'Bot do Utilizador',
    prefixo: '!',
    donos: ['244923456789'], // Coloque seu número com DDI (ex: 2449...)
    fotoMenu: 'https://unsplash.com'
};

function getMenus() {
    const p = configBot.prefixo;
    const topo = `╔═══❖•ೋ° °ೋ•❖═══╗\n   ⚡ *${configBot.nome.toUpperCase()}* ⚡\n╚═══❖•ೋ° °ೋ•❖═══╝`;
    const base = `\n╠═════════════════════╣\n║ 👑 *Sistema:* ${configBot.nome}\n║ 🔹 *Prefixo:* [ ${p} ]\n╚═════════════════════╝`;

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
║ 🔇 ➣ *${p}mutar 10*
║ 🔓 ➣ *${p}abrir* / *${p}fechar*
║ 🗑️ ➣ *${p}apagar*${base}`,

        grupo: `${topo}
╠══ ✦ *GESTÃO DE GRUPO* ✦ ══╣
║ 📢 ➣ *${p}todos texto*
║ 📣 ➣ *${p}marcar texto*
║ 📨 ➣ *${p}bc comunicado*
║ 🧹 ➣ *${p}limpargrupo*
║ 🔗 ➣ *${p}linkgp* / *${p}resetlink*
║ 📜 ➣ *${p}regras*
║ 📊 ➣ *${p}infogrupo*
║ ✏️ ➣ *${p}setbemvindo texto*
║ ✏️ ➣ *${p}setdespedida texto*${base}`,

        jogo: `${topo}
╠══ ✦ *ARENA DE JOGOS (100 PTS)* ✦ ══╣
║ ⚔️ ➣ *${p}matamata* (4 vidas)
║ ❓ ➣ *${p}quiz*
║ ➗ ➣ *${p}matematica*
║ 🧩 ➣ *${p}charada*
║ 📝 ➣ *${p}up* (entrar na sala)
║ ▶️ ➣ *${p}comecar* (ADM/Dono)
║ 🔫 ➣ *${p}matar @user*
║ 💡 ➣ *${p}resposta texto*
║ ⭕ ➣ *${p}velha @amigo*
║ 🎯 ➣ *${p}jogar 1..9*
║ 🏆 ➣ *${p}rank* / *${p}parar*
║ 🎲 ➣ *${p}dado* / *${p}moeda*${base}`,

        play: `${topo}
╠══ ✦ *MÍDIA & FIGURINHAS* ✦ ══╣
║ 🖼️ ➣ *${p}s* / *${p}sticker*
║ 📸 ➣ *${p}toimg*
║ 🔊 ➣ *${p}tts texto*${base}`,

        ferramentas: `${topo}
╠══ ✦ *FERRAMENTAS & IA* ✦ ══╣
║ 🤖 ➣ *${p}ia pergunta*
║ 🌐 ➣ *${p}traduzir texto*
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
╠══ ✦ *DIVERSÃO & INTERAÇÃO* ✦ ══╣
║ ✊ ➣ *${p}ppt pedra/papel/tesoura*
║ 💤 ➣ *${p}afk motivo*${base}`,

        info: `${topo}
╠══ ✦ *INFORMAÇÕES DO SISTEMA* ✦ ══╣
║ 🏓 ➣ *${p}ping*
║ ℹ️ ➣ *${p}infogrupo*${base}`,

        dono: `${topo}
╠══ ✦ *PAINEL DO HOSPEDEIRO* ✦ ══╣
║ 🔒 ➣ *${p}privacidade on/off*
║ 📋 ➣ *${p}listagrupos*
║ ✅ ➣ *${p}ativargp* / *${p}desativargp*
║ 📣 ➣ *${p}bcgeral texto*${base}`
    };
}

module.exports = { configBot, getMenus };
