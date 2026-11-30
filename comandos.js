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
const cacheMeta = new Map();
const limparId = (jid) => String(jid || '').split('@').at(0).split(':').at(0).replace(/\D/g, '');

async function getMetaRapida(sock, from) {
    const agora = Date.now();
    const item = cacheMeta.get(from);
    if (item && agora - item.ts < 120000) return item.data;
    const data = await sock.groupMetadata(from);
    cacheMeta.set(from, { data, ts: agora });
    return data;
}

function getCfg(from) {
    if (!db.grupos) db.grupos = {};
    if (!db.grupos[from]) {
        db.grupos[from] = {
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
    if (['ban', 'add', 'promover', 'rebaixar', 'warn', 'apagar', 'abrir', 'fechar', 'mutar', 'trancarcall', 'anticall'].includes(cmd) || cmd.startsWith('anti')) return '🛡️';
    if (['quiz', 'matematica', 'charada', 'adivinha', 'resposta', 'r', 'parar', 'rank', 'velha', 'jogar', 'batalha', 'ppt', 'dado', 'moeda', 'matamata'].includes(cmd)) return '🎮';
    if (['s', 'sticker', 'toimg', 'ia', 'meta', 'tts', 'wiki', 'traduzir', 'clima', 'calcular', 'qr', 'encurtar', 'converter'].includes(cmd)) return '🤖';
    if (['saldo', 'diario', 'trabalhar', 'pix', 'apostar'].includes(cmd)) return '💰';
    if (['privacidade', 'listagrupos', 'ativargp', 'desativargp', 'bcgeral', 'silenciar', 'bloquear'].includes(cmd)) return '👑';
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

        const cfgGrupo = isGrupo ? getCfg(from) : null;

        if (isGrupo && (cfgGrupo.antilink || cfgGrupo.antipalavrao || cfgGrupo.anti18 || cfgGrupo.antisticker || cfgGrupo.antiflood)) {
            const bloqueado = await verificarModeracao(sock, msg, from, texto, sender, isDono);
            if (bloqueado) return;
        }

        const p = configBot.prefixo;
        if (!texto.startsWith(p)) return;

        const semPrefixo = texto.slice(p.length).trim();
        const partes = semPrefixo.split(/\s+/);
        const cmd = (partes.shift() || '').toLowerCase();
        const argTexto = partes.join(' ').trim();
        if (!cmd) return;

        // Reação instantânea antes de qualquer consulta pesada
        sock.sendMessage(from, { react: { text: obterEmojiReacao(cmd), key: msg.key } }).catch(() => {});

        const ctx = m.extendedTextMessage?.contextInfo;
        const mentionedJid = ctx?.mentionedJid || [];
        const reply = (txt) => sock.sendMessage(from, { text: txt }, { quoted: msg });

        let isAdmin = false;
        let isBotAdmin = false;
        if (isGrupo) {
            if (db.gruposDesativados && db.gruposDesativados.includes(from) && !isDono && cmd !== 'ativargp') return;
            if (cfgGrupo.privacidadeOn && !isDono) return;

            try {
                const meta = await getMetaRapida(sock, from);
                const partUser = meta.participants.find(u => [limparId(u.id), limparId(u.lid), limparId(u.phoneNumber)].some(x => x && idsSender.includes(x)));
                isAdmin = Boolean(partUser && (partUser.admin === 'admin' || partUser.admin === 'superadmin'));
                if (partUser && configBot.donos.includes(limparId(partUser.phoneNumber || partUser.id))) isDono = true;

                const partBot = meta.participants.find(u => [limparId(u.id), limparId(u.lid), limparId(u.phoneNumber)].some(x => x && (x === botNum || x === botLid)));
                isBotAdmin = Boolean(partBot && (partBot.admin === 'admin' || partBot.admin === 'superadmin'));
            } catch {}

            if (!isBotAdmin && !isDono) return;
        }

        if (cmd === 'privacidade') {
            if (!isDono) return reply('👑 Apenas o *Hospedeiro / Dono* pode alterar a privacidade.');
            const modo = (partes.at(0) || '').toLowerCase();
            if (!['on', 'off'].includes(modo)) return reply(`Use: *${p}privacidade on* ou *${p}privacidade off*`);
            if (isGrupo) {
                cfgGrupo.privacidadeOn = (modo === 'on');
                salvarDB();
                return reply(modo === 'on'
                    ? '🔒 *PRIVACIDADE ON:* Apenas o Hospedeiro usa o bot neste grupo.'
                    : '🔓 *PRIVACIDADE OFF:* Membros liberados para comandos públicos.');
            }
            return reply('Use este comando dentro de um grupo.');
        }

        const cmdsAdminOnly = ['ban', 'add', 'promover', 'rebaixar', 'warn', 'apagar', 'abrir', 'fechar', 'mutar', 'trancarcall', 'anticall', 'bemvindo', 'setbemvindo', 'setdespedida', 'setpromover', 'setrebaixar', 'marcar', 'tagall', 'todos', 'bc', 'linkgp', 'resetlink', 'sorteio'];
        if ((cmd.startsWith('anti') || cmdsAdminOnly.includes(cmd)) && !isAdmin && !isDono) {
            return reply('🛡️ *ACESSO NEGADO!* Comando exclusivo para *Administradores* ou *Hospedeiro*.');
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
            if (cmd === 'menuadmin' && !isAdmin && !isDono) return reply('🛡️ O *Menu Admin* é exclusivo para *Administradores*.');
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
        if (await gerenciarDiversao(sock, msg, from, cmd, partes, argTexto, sender, mentionedJid, ctx, reply) !== null) return;

    } catch (e) {
        console.error('Erro comando:', e.message);
    }
}

module.exports = { responderComando, getCfg };
