const { configBot, getMenus, gerarImagemMenu } = require('./config');
const { db, salvarDB } = require('./database');
const { executarGrupo, verificarModeracao } = require('./grupo');
const { executarMidia } = require('./midia');
const { gerenciarJogos } = require('./jogos');
const { executarExtras } = require('./extras');
const { gerenciarNovos } = require('./novos');
const { gerenciarDiversao } = require('./diversao');
const { gerenciarSuperCmds, checarAfk } = require('./supercmds');

const donosLids = new Set();
const limparId = (jid) => (jid || '').split('@').at(0).split(':').at(0).replace(/\D/g, '');

function getCfg(from) {
    if (!db.grupos) db.grupos = {};
    if (!db.grupos[from]) {
        db.grupos[from] = {
            ativo: false,
            antilink: false, antipalavrao: false, anti18: false,
            antiflood: false, antisticker: false, bemvindo: false,
            trancarcall: false, privacidadeOn: false,
            textoBemVindo: '👋 Bem-vindo(a) @user ao grupo!',
            textoDespedida: '🚪 @user saiu do grupo.',
            textoPromover: '👑 @user agora é Administrador!',
            textoRebaixar: '📉 @user deixou de ser Administrador.'
        };
    }
    return db.grupos[from];
}

function extrairConteudoMsg(msg) {
    let m = msg.message || {};
    if (m.ephemeralMessage?.message) m = m.ephemeralMessage.message;
    if (m.viewOnceMessage?.message) m = m.viewOnceMessage.message;
    if (m.viewOnceMessageV2?.message) m = m.viewOnceMessageV2.message;

    const texto = (
        m.conversation ||
        m.extendedTextMessage?.text ||
        m.imageMessage?.caption ||
        m.videoMessage?.caption ||
        m.documentMessage?.caption ||
        ''
    ).trim();

    return { m, texto };
}

function obterEmojiReacao(cmd) {
    if (cmd.startsWith('menu') || cmd === 'help') return '⚡';
    if (['ban', 'add', 'promover', 'rebaixar', 'warn', 'apagar', 'abrir', 'fechar', 'mutar', 'trancarcall'].includes(cmd) || cmd.startsWith('anti')) return '🛡️';
    if (['quiz', 'matematica', 'charada', 'adivinha', 'resposta', 'parar', 'rank', 'velha', 'jogar', 'batalha', 'ppt', 'dado', 'moeda'].includes(cmd)) return '🎮';
    if (['s', 'sticker', 'toimg', 'ia', 'meta', 'tts', 'wiki', 'traduzir', 'clima', 'calcular', 'qr', 'encurtar', 'converter'].includes(cmd)) return '🤖';
    if (['saldo', 'diario', 'trabalhar', 'pix', 'apostar'].includes(cmd)) return '💰';
    if (['ligabot', 'desligabot', 'privacidade', 'listagrupos', 'ativargp', 'desativargp', 'bcgeral', 'silenciar', 'bloquear'].includes(cmd)) return '👑';
    return '✨';
}

async function responderComando(sock, msg) {
    try {
        const from = msg.key.remoteJid || '';
        if (!from || from === 'status@broadcast') return;
        const isGrupo = from.endsWith('@g.us');

        const { m, texto } = extrairConteudoMsg(msg);

        const sender = isGrupo ? (msg.key.participant || msg.key.participantAlt || from) : from;
        const senderNum = limparId(sender);
        const senderAltNum = limparId(msg.key.participantAlt || '');
        const botNum = limparId(sock.user?.id || '');
        const botLid = limparId(sock.user?.lid || '');

        if (botNum) donosLids.add(botNum);
        if (botLid) donosLids.add(botLid);
        if (msg.key.fromMe && senderNum) donosLids.add(senderNum);

        const idsSender = [senderNum, senderAltNum].filter(Boolean);
        let isDono = Boolean(msg.key.fromMe) || idsSender.some(id => configBot.donos.includes(id) || donosLids.has(id));

        let isAdmin = false;
        let isBotAdmin = false;
        if (isGrupo) {
            try {
                const meta = await sock.groupMetadata(from);
                const partUser = meta.participants.find(u => [limparId(u.id), limparId(u.lid), limparId(u.phoneNumber)].some(x => x && idsSender.includes(x)));
                isAdmin = Boolean(partUser && (partUser.admin === 'admin' || partUser.admin === 'superadmin'));
                if (partUser && configBot.donos.includes(limparId(partUser.phoneNumber || partUser.id))) isDono = true;

                const partBot = meta.participants.find(u => [limparId(u.id), limparId(u.lid), limparId(u.phoneNumber)].some(x => x && (x === botNum || x === botLid)));
                isBotAdmin = Boolean(partBot && (partBot.admin === 'admin' || partBot.admin === 'superadmin'));
            } catch {}
        }

        const cfgGrupo = isGrupo ? getCfg(from) : null;

        // Moderação automática (atua sempre que o grupo estiver ativado com !ligabot)
        if (isGrupo && cfgGrupo.ativo && typeof verificarModeracao === 'function') {
            const bloqueado = await verificarModeracao(sock, msg, from, texto, sender, isDono, cfgGrupo);
            if (bloqueado) return;
        }

        const p = configBot.prefixo;
        if (!texto.startsWith(p)) return;

        const semPrefixo = texto.slice(p.length).trim();
        const partes = semPrefixo.split(/\s+/);
        const cmd = (partes.shift() || '').toLowerCase();
        const argTexto = partes.join(' ').trim();
        if (!cmd) return;

        const ctx = m.extendedTextMessage?.contextInfo;
        const mentionedJid = ctx?.mentionedJid || [];
        const reply = (txt) => sock.sendMessage(from, { text: txt }, { quoted: msg });

        // Ativar / Desativar o bot no grupo (!ligabot / !desligabot)
        if (cmd === 'ligabot' && isGrupo) {
            if (!isDono && !isAdmin) return reply('👑 Apenas o *Hospedeiro / Dono* ou *Admins* podem usar *!ligabot*.');
            if (isDono && senderNum) donosLids.add(senderNum);
            cfgGrupo.ativo = true;
            salvarDB();
            sock.sendMessage(from, { react: { text: '✅', key: msg.key } }).catch(() => {});
            return reply('⚡ *NEXUS BOT ATIVADO NESTE GRUPO!*\nO bot agora está operando aqui.');
        }

        if (cmd === 'desligabot' && isGrupo) {
            if (!isDono && !isAdmin) return reply('👑 Apenas o *Hospedeiro / Dono* ou *Admins* podem usar *!desligabot*.');
            cfgGrupo.ativo = false;
            salvarDB();
            sock.sendMessage(from, { react: { text: '🛑', key: msg.key } }).catch(() => {});
            return reply('🛑 *NEXUS BOT DESATIVADO NESTE GRUPO!*\nO bot parou de operar aqui até ser ativado novamente com *!ligabot*.');
        }

        // TRAVA ABSOLUTA: Nos grupos, o bot NÃO opera se não foi ativado com !ligabot
        if (isGrupo && !cfgGrupo.ativo && !(isDono && cmd === 'ativargp')) {
            return;
        }

        // Reação automática com emoji correspondente ao comando
        sock.sendMessage(from, { react: { text: obterEmojiReacao(cmd), key: msg.key } }).catch(() => {});

        if (cmd === 'privacidade') {
            if (!isDono) return reply('👑 Apenas o *Hospedeiro / Dono* pode alterar a privacidade.');
            const modo = (partes.at(0) || '').toLowerCase();
            if (!['on', 'off'].includes(modo)) return reply(`Use: *${p}privacidade on* (só o Hospedeiro usa neste grupo) ou *${p}privacidade off* (libera comandos públicos aos membros).`);
            if (isGrupo) {
                cfgGrupo.privacidadeOn = (modo === 'on');
                salvarDB();
                return reply(modo === 'on'
                    ? '🔒 *PRIVACIDADE ON NESTE GRUPO!*\nO bot parou de operar para todos os membros comuns e responderá *apenas ao Hospedeiro* neste grupo.'
                    : '🔓 *PRIVACIDADE OFF NESTE GRUPO!*\nO bot voltou a funcionar para os membros nos menus e comandos que não exigem ADM.');
            }
            return reply('Use este comando dentro de um grupo.');
        }

        if (isGrupo) {
            if (cfgGrupo.privacidadeOn && !isDono) return;
            if (!isBotAdmin && !isDono) return;
        }

        const cmdsAdminOnly = ['ban', 'add', 'promover', 'rebaixar', 'warn', 'apagar', 'abrir', 'fechar', 'mutar', 'trancarcall', 'bemvindo', 'setbemvindo', 'setdespedida', 'setpromover', 'setrebaixar', 'marcar', 'tagall', 'todos', 'bc', 'linkgp', 'resetlink', 'sorteio'];
        if ((cmd.startsWith('anti') || cmdsAdminOnly.includes(cmd)) && !isAdmin && !isDono) {
            return reply('🛡️ *ACESSO NEGADO!* Este comando exige privilégios de *Administrador* ou *Hospedeiro*.');
        }

        const menus = getMenus();
        const mapaMenus = {
            menu: menus.principal, help: menus.principal,
            menuadmin: menus.admin, menugrupo: menus.grupo,
            menujogo: menus.jogo, menuplay: menus.play,
            menuferramentas: menus.ferramentas, menueconomia: menus.economia,
            menudiversao: menus.diversao, menuinfo: menus.info,
            menudono: menus.dono
        };
        if (mapaMenus[cmd]) {
            if (cmd === 'menudono' && !isDono) return reply('👑 Acesso restrito ao *Hospedeiro / Dono*.');
            if (cmd === 'menuadmin' && !isAdmin && !isDono) return reply('🛡️ O *Menu Admin* é exclusivo para *Administradores* e *Hospedeiro*.');
            const img = await gerarImagemMenu();
            return sock.sendMessage(from, { image: img, caption: mapaMenus[cmd] }, { quoted: msg });
        }

        if (isGrupo && cmd !== 'afk') checarAfk(sock, msg, from, sender, mentionedJid, ctx);

        if (await gerenciarJogos(sock, msg, from, cmd, partes, argTexto, sender, isAdmin, isDono, reply) !== null) return;
        if (await gerenciarSuperCmds(sock, msg, from, cmd, partes, argTexto, sender, mentionedJid, ctx, reply) !== null) return;
        if (await executarMidia(sock, msg, from, cmd, partes, argTexto, reply) !== null) return;
        if (isGrupo && await executarGrupo(sock, msg, from, cmd, partes, argTexto, sender, isAdmin, isBotAdmin, isDono, mentionedJid, ctx, reply) !== null) return;
        if (await executarExtras(sock, msg, from, cmd, partes, argTexto, sender, isDono, reply) !== null) return;
        if (await gerenciarNovos(sock, msg, from, cmd, partes, argTexto, sender, mentionedJid, ctx, reply) !== null) return;
