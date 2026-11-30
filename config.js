const fs = require('fs');
const path = require('path');

const configBot = {
    nomeBot: '⚡ NEXUS BOT AI v4.0',
    prefixo: '!',
    donos: ['244932807987']
};

async function gerarImagemMenu() {
    for (const ext of ['png', 'jpg', 'jpeg', 'webp']) {
        const arq = path.join(__dirname, 'foto-bot.' + ext);
        if (fs.existsSync(arq)) return fs.readFileSync(arq);
    }
    try {
        const res = await fetch('https://unsplash.com');
        if (res.ok) return Buffer.from(await res.arrayBuffer());
    } catch {}
    return Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
}

function getMenus() {
    const p = configBot.prefixo;
    const b = configBot.nomeBot;
    return {
        principal: `╭━━〔 ⚡ *${b}* 〕━━╮
┃ 🤖 *NÚCLEO INTELIGENTE ONLINE*
┃ ⚙️ *Prefixo:* [ *${p}* ]
┃ 🛡️ *Protocolo:* Segurança & IA Ativos
╰━━━━━━━━━━━━━━━━━━━━━━╯

╭━━〔 📂 *ARQUITETURA DE MÓDULOS* 〕━━╮
┃ ➣ *${p}menuadmin* — Moderação & Blindagem (ADM)
┃ ➣ *${p}menugrupo* — Gestão & Automação (ADM)
┃ ➣ *${p}menujogo* — Torneios (30s / 100pts)
┃ ➣ *${p}menuplay* — Estúdio de Mídia & IA
┃ ➣ *${p}menuferramentas* — Utilitários Avançados
┃ ➣ *${p}menueconomia* — Sistema Bancário (Kz)
┃ ➣ *${p}menudiversao* — Social & Entretenimento
┃ ➣ *${p}menuinfo* — Telemetria & Diagnóstico
┃ ➣ *${p}menudono* — Controle do Hospedeiro
╰━━━━━━━━━━━━━━━━━━━━━━━━━━━━╯
💡 _Nota: O bot só opera nos grupos ativados pelo Hospedeiro com *${p}ligabot* e onde possua cargo de ADM._`,

        admin: `╭━━〔 🛡️ *MÓDULO DE MODERAÇÃO* 〕━━╮
┃ ⚠️ _Privilégio exigido: ADMs & Hospedeiro_
┃
┃ ➣ *${p}ban @user* — Expulsão imediata do membro
┃ ➣ *${p}add 923456789* — Integração direta ao grupo
┃ ➣ *${p}promover @user* — Eleva membro a Admin
┃ ➣ *${p}rebaixar @user* — Revoga privilégio de Admin
┃ ➣ *${p}warn @user* — Advertência (3/3 = Expulsão)
┃ ➣ *${p}apagar* — Exclui mensagem respondida
┃ ➣ *${p}abrir* | *${p}fechar* — Controle de fluxo do chat
┃ ➣ *${p}mutar 10* — Bloqueio temporário (minutos)
┃ ➣ *${p}trancarcall on/off* — Tranca chamada/sala (só entra)
┃
┃ 🔒 *PROTOCOLOS DE DEFESA (ANTI):*
┃ ➣ *${p}antilink on/off* — Apaga link e bane infrator
┃ ➣ *${p}antipalavrao on/off* — Apaga ofensa e bane membro
┃ ➣ *${p}anti+18 on/off* — Apaga conteúdo +18 e bane membro
┃ ➣ *${p}antiflood on/off* — Contenção de spam
┃ ➣ *${p}antisticker on/off* — Bloqueio de figurinhas
╰━━━━━━━━━━━━━━━━━━━━━━━━━━━━╯`,

        grupo: `╭━━〔 👥 *GESTÃO DE COMUNIDADE* 〕━━╮
┃ ➣ *${p}marcar texto* — Notifica membros comuns (ADM)
┃ ➣ *${p}todos texto* — Notificação geral TagAll (ADM)
┃ ➣ *${p}bc texto* — Comunicado oficial (ADM)
┃ ➣ *${p}admins* — Lista a equipe administrativa
┃ ➣ *${p}infogrupo* — Telemetria do grupo
┃ ➣ *${p}regras* — Diretrizes do grupo
┃ ➣ *${p}linkgp* | *${p}resetlink* — Convite oficial (ADM)
┃ ➣ *${p}sorteio prêmio* — Sorteio auditado (ADM)
┃ ➣ *${p}enquete Pergunta | Op1 | Op2* — Votação
┃ ➣ *${p}rankativos* | *${p}inativos* — Métricas de atividade
┃ ➣ *${p}limparchat* — Limpeza visual da tela
┃ ➣ *${p}bemvindo on/off* — Recepção com foto (ADM)
┃ ➣ *${p}setbemvindo* / *${p}setdespedida* — Textos (ADM)
┃ ➣ *${p}setpromover* / *${p}setrebaixar* — Textos (ADM)
╰━━━━━━━━━━━━━━━━━━━━━━━━━━━━╯`,

        jogo: `╭━━〔 🎮 *ARENA DE TORNEIOS (30s / 100 PTS)* 〕━━╮
┃ 🏆 _Cada acerto dá +10 pts. Quem fizer 100 pts vence!_
┃ 🛑 _ADMs ou Hospedeiro encerram com *${p}parar*_
┃
┃ ➣ *${p}quiz* — Torneio de Conhecimentos (A/B/C/D)
┃ ➣ *${p}matematica* — Torneio de Cálculo Rápido
┃ ➣ *${p}charada* — Torneio de Enigmas & Lógica
┃ ➣ *${p}adivinha* — Torneio de Palavras Secretas
┃ ➣ *${p}resposta texto* — Envia seu palpite na rodada
┃ ➣ *${p}parar* — Encerra o torneio atual (ADM/Dono)
┃ ➣ *${p}rank* — Ranking global de campeões
┃
┃ ⚔️ *MODOS DE COMBATE & SORTE:*
┃ ➣ *${p}velha @user* + *${p}jogar 1..9* — Jogo da Velha
┃ ➣ *${p}batalha @u1 @u2* — Simulação de duelo
┃ ➣ *${p}ppt pedra/papel/tesoura* — Desafio rápido
┃ ➣ *${p}dado* | *${p}moeda* — Sorteio instantâneo
╰━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━╯`,

        play: `╭━━〔 🎨 *ESTÚDIO DE MÍDIA & IA* 〕━━╮
┃ ➣ *${p}s* — Converte foto/vídeo em figurinha
┃ ➣ *${p}toimg* — Converte figurinha em imagem HD
┃ ➣ *${p}ia pergunta* — Inteligência Artificial avançada
┃ ➣ *${p}meta pergunta* — Assistente Meta AI
┃ ➣ *${p}tts texto* — Sintetizador de voz em Português
┃ ➣ *${p}wiki assunto* — Consulta enciclopédica
╰━━━━━━━━━━━━━━━━━━━━━━━━━━━━╯`,

        ferramentas: `╭━━〔 🛠️ *FERRAMENTAS TECNOLÓGICAS* 〕━━╮
┃ ➣ *${p}traduzir en texto* — Tradutor neural instantâneo
┃ ➣ *${p}clima Luanda* — Meteorologia em tempo real
┃ ➣ *${p}calcular 25*4+10* — Calculadora científica
┃ ➣ *${p}qr texto* — Gerador de QR Code PNG
┃ ➣ *${p}encurtar link* — Encurtador de URLs
┃ ➣ *${p}operadora 923456789* — Rastreador Unitel/Movicel/Africell
┃ ➣ *${p}converter 100 USD AOA* — Câmbio em tempo real
┃ ➣ *${p}afk motivo* — Modo ausente inteligente
┃ ➣ *${p}senha* — Gerador de chave criptográfica
┃ ➣ *${p}sortearnumero 1 100* — Gerador numérico
╰━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━╯`,

        economia: `╭━━〔 💰 *BANCO CENTRAL VIRTUAL (Kz)* 〕━━╮
┃ ➣ *${p}saldo* — Extrato da sua conta em Kwanzas
┃ ➣ *${p}diario* — Bônus diário de +500 Kz
┃ ➣ *${p}trabalhar* — Remuneração por turno (+Kz)
┃ ➣ *${p}pix @user valor* — Transferência instantânea
┃ ➣ *${p}apostar valor* — Multiplicador de risco
╰━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━╯`,

        diversao: `╭━━〔 🎭 *INTERAÇÃO & ENTRETENIMENTO* 〕━━╮
┃ ➣ *${p}fakemsg @user texto* — Simulador de citação
┃ ➣ *${p}casar @user* | *${p}aceitarcasamento* | *${p}divorciar*
┃ ➣ *${p}ship @u1 @u2* — Scanner de compatibilidade
┃ ➣ *${p}prisao @user* — Cartaz de prisão
┃ ➣ *${p}topbonitos* — Pódio do grupo
┃ ➣ *${p}fofoca* — Radar de notícias do grupo
┃ ➣ *${p}corno @u* | *${p}sorte* | *${p}chance texto*
┃ ➣ *${p}cantada @u* | *${p}beijar @u* | *${p}tapa @u* | *${p}abraco @u*
┃ ➣ *${p}piada* | *${p}conselho* | *${p}frase* | *${p}verdade* | *${p}desafio*
╰━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━╯`,

        info: `╭━━〔 ℹ️ *DIAGNÓSTICO DO SISTEMA* 〕━━╮
┃ ➣ *${p}ping* — Latência e velocidade do servidor
┃ ➣ *${p}status* — Telemetria de memória e uptime
┃ ➣ *${p}info* — Arquitetura do sistema
┃ ➣ *${p}horas* — Relógio sincronizado (Luanda)
┃ ➣ *${p}perfil* — Ficha técnica do usuário
┃ ➣ *${p}criador* — Créditos de desenvolvimento
╰━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━╯`,

        dono: `╭━━〔 👑 *PAINEL DO HOSPEDEIRO / DONO* 〕━━╮
┃ ➣ *${p}ligabot* — Ativa o bot neste grupo (Obrigatório)
┃ ➣ *${p}desligabot* — Desativa o bot neste grupo
┃ ➣ *${p}privacidade on* — Bloqueia membros neste grupo (só Dono usa)
┃ ➣ *${p}privacidade off* — Libera comandos públicos aos membros
┃ ➣ *${p}listagrupos* — Lista grupos conectados
┃ ➣ *${p}ativargp N* | *${p}desativargp N* — Ativa/desativa por número
┃ ➣ *${p}bcgeral texto* — Transmissão global em todos grupos
┃ ➣ *${p}silenciar @u* | *${p}dessilenciar @u* — Silencia alvo
┃ ➣ *${p}bloquear @u* | *${p}desbloquear @u* — Ban global do bot
┃ ➣ *${p}setprefixo !* | *${p}setnomebot* | *${p}setfotobot*
┃ ➣ *${p}statusbot texto* | *${p}limpar* — Manutenção
╰━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━╯`
    };
}

module.exports = { configBot, getMenus, gerarImagemMenu };
