const { configBot } = require('./config');

const getMenus = () => {
    const p = configBot.prefixo;
    return {
        menuPrincipal: `╭━━━〔 *${configBot.nome}* 〕━━━╮
┃ 👑 *Criador:* ${configBot.donoNome}
┃ 📱 *Host:* +244 962 308 686
┃ ⚙️ *Prefixo Atual:* [ *${p}* ]
┃
┣━━〔 📂 *ESCOLHA UM MENU* 〕━━
┃ 📊 ${p}menuinfo
┃ 🛡️ ${p}menuadmin
┃ 👥 ${p}menugrupo
┃ 🖼️ ${p}menuplay
┃ 🎮 ${p}menujogo
┃ 💰 ${p}menueconomia
┃ 😂 ${p}menudiversao
┃ 🛠️ ${p}menuferramentas
┃ 👑 ${p}menudono
╰━━━━━━━━━━━━━━━━━━━━━━━━━╯`,

        menuInfo: `╭━━━〔 📊 *INFORMAÇÕES* 〕━━━╮
┃ 🏓 ${p}ping | ℹ️ ${p}info | 🟢 ${p}status
┃ 🕒 ${p}horas | 👤 ${p}perfil | 👑 ${p}criador
╰━━━━━━━━━━━━━━━━━━━━━━━━━╯`,

        menuAdmin: `╭━━━〔 🛡️ *ADMINISTRAÇÃO* 〕━━━╮
┃ 🚫 ${p}ban @user | ➕ ${p}add 923xxxxxx
┃ ⬆️ ${p}promover @user | ⬇️ ${p}rebaixar @user
┃ 🗑️ ${p}apagar | ⚠️ ${p}warn @user
╰━━━━━━━━━━━━━━━━━━━━━━━━━╯`,

        menuGrupo: `╭━━━〔 👥 *GESTÃO DE GRUPO* 〕━━━╮
┃ 🔓 ${p}abrir | 🔒 ${p}fechar
┃ 🔐 ${p}trancarcall on|off (Ninguém sai!)
┃ ⏳ ${p}mutar minutos | 🎁 ${p}sorteio prêmio
┃ 📢 ${p}marcar | 📣 ${p}tagall | todos
┃ 📊 ${p}enquete Pergunta | Op1 | Op2
┃ 🏆 ${p}rankativos | 👻 ${p}inativos
┃ 👮 ${p}admins | 📌 ${p}infogrupo
┃ 🔗 ${p}linkgp | 🔄 ${p}resetlink
┃ 👋 ${p}bemvindo on|off
┃ ✏️ ${p}setbemvindo | 🚪 ${p}setdespedida
┃ 👑 ${p}setpromover | 📉 ${p}setrebaixar
┃ 🔗 ${p}antilink on|off | 🤬 ${p}antipalavrao on|off
┃ 🔞 ${p}anti+18 on|off | 🌊 ${p}antiflood on|off
┃ 🖼️ ${p}antisticker on|off | 📜 ${p}regras | limparchat
╰━━━━━━━━━━━━━━━━━━━━━━━━━╯`,

        menuPlay: `╭━━━〔 🖼️ *FIGURINHAS & VOZ* 〕━━━╮
┃ 🖼️ ${p}s (Foto para figurinha)
┃ 🔄 ${p}toimg (Figurinha para foto)
┃ 🗣️ ${p}tts texto (Texto em voz)
╰━━━━━━━━━━━━━━━━━━━━━━━━━╯`,

        menuJogos: `╭━━━〔 🎮 *JOGOS & TORNEIOS* 〕━━━╮
┃ 🔫 ${p}batalha @u1 @u2
┃ ⭕ ${p}velha @user | ⚔️ ${p}matamata
┃ ✋ ${p}up | ▶️ ${p}comecar | 💀 ${p}matar @user
┃ 🔢 ${p}adivinha | 🧠 ${p}quiz | ➗ ${p}matematica
┃ ❓ ${p}charada | 🔤 ${p}palavra | 🏳️ ${p}bandeira
┃ 🪢 ${p}forca | 💬 ${p}resposta | 🛑 ${p}parar
┃ 🥇 ${p}rank | ✂️ ${p}ppt | 🎲 ${p}dado | 🪙 ${p}moeda
╰━━━━━━━━━━━━━━━━━━━━━━━━━╯`,

        menuEconomia: `╭━━━〔 💰 *ECONOMIA & BANCO* 〕━━━╮
┃ 🎁 ${p}diario | trabalhe: !trabalhar
┃ 💳 ${p}saldo (Ver seus Kwanzas)
┃ 🏆 ${p}topricos (Ranking dos milionários)
┃ 🔫 ${p}saldo (Ver carteira)
┃ 💸 ${p}pix @user valor (Transferir)
┃ 🎰 ${p}apostar valor (Dobrar ou perder)
╰━━━━━━━━━━━━━━━━━━━━━━━━━╯`,

        menuDiversao: `╭━━━〔 😂 *DIVERSÃO EXCLUSIVA* 〕━━━╮
┃ 🎭 ${p}fakemsg @user texto (Trolagem!)
┃ 💍 ${p}casar @user | 💔 ${p}divorciar
┃ 💘 ${p}ship @u1 @u2 | wanted @user | prisao @user | topgado | topbonitos | conselho
┃ 🍀 ${p}sorte | 🤣 ${p}piada | ✨ ${p}frase
┃ 🤫 ${p}verdade | 🔥 ${p}desafio
┃ ⚔️ ${p}duelo @user | cantada @user | gado @user | beijar @user | tapa @user | 📊 ${p}chance pergunta
╰━━━━━━━━━━━━━━━━━━━━━━━━━╯`,

        menuFerramentas: `╭━━━〔 🛠️ *FERRAMENTAS & IA* 〕━━━╮
┃ 🤖 ${p}ia pergunta | 📝 ${p}resumir texto
┃ 📚 ${p}wiki assunto | operadora 923 | sortearnumero 1 100 | 💱 ${p}converter 100 USD AOA
┃ 🌐 ${p}traduzir en texto | 📲 ${p}qr texto
┃ 🌦️ ${p}clima cidade | 🧮 ${p}calculadora 15 * 4
╰━━━━━━━━━━━━━━━━━━━━━━━━━╯`,

        menuDono: `╭━━━〔 👑 *PAINEL DO DONO* 〕━━━╮
┃ 📵 ${p}anticall on|off (Recusa ligações)
┃ 📡 ${p}listagrupos | ativargp N | desativargp N | bcgeral | 📝 ${p}statusbot texto
┃ 🔇 ${p}silenciar @user | 🔊 ${p}dessilenciar @user
┃ ⚙️ ${p}setprefixo novo | 🖼️ ${p}setfotobot
┃ ✏️ ${p}setnomebot nome | 🔒 ${p}privacidade on|off
┃ ⛔ ${p}bloquear @user | ✅ ${p}desbloquear @user
┃ 📢 ${p}bc texto | 🧹 ${p}limpar
╰━━━━━━━━━━━━━━━━━━━━━━━━━╯`
    };
};

module.exports = { getMenus };






