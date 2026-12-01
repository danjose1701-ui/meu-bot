const cfgMod = require('./config');
const configBot = cfgMod.configBot || { prefixo: '!', donos: [] };
const getMenus = cfgMod.getMenus || (() => ({ principal: 'Menu' }));
const gerarImagemMenu = cfgMod.gerarImagemMenu;

const { db, salvarDB } = require('./database');
const { executarGrupo, verificarModeracao } = require('./grupo');
const { gerenciarJogos, checarEmojiMataMata } = require('./jogos');

let executarMidia = async () => null;
let executarExtras = async () => null;
let gerenciarNovos = async () => null;
let gerenciarDiversao = async () => null;
let gerenciarSuperCmds = async () => null;
let checarAfk = () => {};

try { executarMidia = require('./midia').executarMidia || executarMidia; } catch {}
try { executarExtras = require('./extras').executarExtras || executarExtras; } catch {}
try { gerenciarNovos = require('./novos').gerenciarNovos || gerenciarNovos; } catch {}
try { gerenciarDiversao = require('./diversao').gerenciarDiversao || gerenciarDiversao; } catch {}
try {
    const sc = require('./supercmds');
    gerenciarSuperCmds = sc.gerenciarSuperCmds || gerenciarSuperCmds;
    checarAfk = sc.checarAfk || checarAfk;
} catch {}

const donosLids = new Set();
const cacheMeta = new Map();
const limparId = (jid) => String(jid || '').split('@').at(0).split(':').at(0).replace(/\D/g, '');

async function getMetaRapida(sock, from) {
    const agora = Date.now();
    const item = cacheMeta.get(from);
    if (item && agora - item.ts < 60000) return item.data;
    const data = await sock.groupMetadata(from);
    cacheMeta.set(from, { data, ts: agora });
    return data;
}

function getCfg(from) {
    if (!db.grupos) db.grupos = {};
    if (!db.grupos[from]) {
        db.grupos[from] = { antilink: false, antipalavrao: false, anti18: false, antiflood: false, antisticker: false, bemvindo: false, trancarcall: false, privacidadeOn: false };
    }
    return db.grupos[from];
}

function extrairConteudoMsg(msg) {
    let m = msg.message || {};
    if (m.ephemeralMessage?.message) m = m.ephemeralMessage.message;
    if (m.viewOnceMessage?.message) m = m.viewOnceMessage.message;
    if (m.viewOnceMessageV2?.message) m = m.viewOnceMessageV2.message;
    const texto = (m.conversation || m.extendedTextMessage?.text || m.imageMessage?.caption || m.videoMessage?.caption || m.documentMessage?.caption || '').trim();
    return { m, texto };
}

function obterEmojiReacao(cmd) {
    if (cmd.startsWith('menu') || cmd === 'help') return '⚡';
    if (['ban', 'add', 'promover', 'rebaixar', 'warn', 'apagar', 'abrir', 'fechar', 'mutar', 'trancarcall', 'anticall'].includes(cmd) || cmd.startsWith('anti')) return '🛡️';
    if (['quiz', 'matematica', 'charada', 'adivinha', 'resposta', 'r', 'parar', 'rank', 'velha', 'jogar', 'ppt', 'dado', 'moeda', 'matamata', 'up', 'comecar', 'matar'].includes(cmd)) return '🎮';
    if (['s', 'sticker', 'toimg', 'ia', 'meta', 'tts', 'wiki', 'traduzir', 'clima', 'calcular', 'qr', 'encurtar', 'converter'].includes(cmd)) return '🤖';
    if (['saldo', 'diario', 'trabalhar', 'pix', 'apostar'].includes(cmd)) return '💰';
    if (['privacidade', 'listagrupos', 'ativargp', 'desativargp', 'bcgeral', 'silenciar', 'bloquear'].includes(cmd)) return '👑';
    return '✨';
}

async function responderComando(sock, msg) {
    const from = msg.key.remoteJid || '';
    if (!from || from === 'status@broadcast') return;
    const reply = (txt) => sock.sendMessage(from, { text: txt }, msg.key.fromMe ? {} : { quoted: msg });

    try {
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

        const listaDonos = Array.isArray(configBot.donos) ? configBot.donos.map(limparId) : [];
        const idsSender = [senderNum, senderAltNum].filter(Boolean);
        let isDono = Boolean(msg.key.fromMe) || idsSender.some(id => listaDonos.includes(id) || donosLids.has(id));
        const cfgGrupo = isGrupo ? getCfg(from) : null;

        if (isGrupo && (cfgGrupo.antilink || cfgGrupo.antipalavrao || cfgGrupo.anti18 || cfgGrupo.antisticker || cfgGrupo.antiflood)) {
            if (await verificarModeracao(sock, msg, from, texto, sender, isDono)) return;
        }

        if (isGrupo && typeof checarEmojiMataMata === 'function') {
            if (checarEmojiMataMata(sock, msg, from, sender)) return;
        }

        const p = configBot.prefixo || '!';
        if (!texto.startsWith(p)) return;

        const semPrefixo = texto.slice(p.length).trim();
        const partes = semPrefixo.split(/\s+/);
        const cmd = (partes.shift() || '').toLowerCase();
        const argTexto = partes.join(' ').trim();
        if (!cmd) return;

        sock.sendMessage(from, { react: { text: obterEmojiReacao(cmd), key: msg.key } }).catch(() => {});

        const ctx = m.extendedTextMessage?.contextInfo;
        const mentionedJid = ctx?.mentionedJid || [];

        let isAdmin = false;
        let isBotAdmin = false;
        if (isGrupo) {
            if (db.gruposDesativados && db.gruposDesativados.includes(from) && !isDono && cmd !== 'ativargp') return;
            if (cfgGrupo.privacidadeOn && !isDono) return;
            try {
                const meta = await getMetaRapida(sock, from);
                const partUser = meta.participants.find(u => [limparId(u.id), limparId(u.lid), limparId(u.phoneNumber)].some(x => x && idsSender.includes(x)));
                if (partUser) {
                    isAdmin = (partUser.admin === 'admin' || partUser.admin === 'superadmin');
                    const realUserNum = limparId(partUser.phoneNumber || partUser.id);
                    if (listaDonos.includes(realUserNum)) {
                        isDono = true;
                        if (partUser.lid) donosLids.add(limparId(partUser.lid));
                    }
                }
                const idsBot = [botNum, botLid, ...listaDonos].filter(Boolean);
                const partBot = meta.participants.find(u => [limparId(u.id), limparId(u.lid), limparId(u.phoneNumber)].some(x => x && idsBot.includes(x)));
                isBotAdmin = Boolean(partBot && (partBot.admin === 'admin' || partBot.admin === 'superadmin'));
            } catch {}
            if (!isBotAdmin && !isDono) return;
        }

        if (cmd === 'privacidade') {
            if (!isDono) return reply('👑 Apenas o *Hospedeiro / Dono* pode alterar a privacidade.');
            const modo = (partes.at(0) || '').toLowerCase();
            if (!['on', 'off'].includes(modo)) return reply(`Use: *${p}privacidade on* ou *${p}privacidade off*`);
            if (isGrupo) {
                cfgGrupo.privacidadeOn = (modo === 'on'); salvarDB();
                return reply(modo === 'on' ? '🔒 *PRIVACIDADE ON:* Apenas o Hospedeiro usa o bot neste grupo.' : '🔓 *PRIVACIDADE OFF:* Membros liberados para comandos públicos.');
            }
            return reply('Use este comando dentro de um grupo.');
        }

        const cmdsAdminOnly = ['ban', 'add', 'promover', 'rebaixar', 'warn', 'apagar', 'abrir', 'fechar', 'mutar', 'trancarcall', 'anticall', 'bemvindo', 'setbemvindo', 'setdespedida', 'setpromover', 'setrebaixar', 'marcar', 'tagall', 'todos', 'bc', 'linkgp', 'resetlink', 'sorteio', 'limpargrupo', 'limparchat', 'limpatela', 'limpar'];
        if ((cmd.startsWith('anti') || cmdsAdminOnly.includes(cmd)) && !isAdmin && !isDono) {
            return reply('🛡️ *ACESSO NEGADO!* Comando exclusivo para *Administradores* ou *Hospedeiro*.');
        }

        const menus = getMenus();
        const mapaMenus = { menu: menus.principal, help: menus.principal, menuadmin: menus.admin, menugrupo: menus.grupo, menujogo: menus.jogo, menuplay: menus.play, menuferramentas: menus.ferramentas, menueconomia: menus.economia, menudiversao: menus.diversao, menuinfo: menus.info, menudono: menus.dono };
        if (mapaMenus[cmd]) {
            if (cmd === 'menudono' && !isDono) return reply('👑 Acesso restrito ao *Hospedeiro / Dono*.');
            if (cmd === 'menuadmin' && !isAdmin && !isDono) return reply('🛡️ O *Menu Admin* é exclusivo para *Administradores*.');
            if (typeof gerarImagemMenu === 'function') {
                const img = await gerarImagemMenu();
                return sock.sendMessage(from, { image: img, caption: mapaMenus[cmd] }, msg.key.fromMe ? {} : { quoted: msg });
            }
            return reply(mapaMenus[cmd]);
        }

        if (isGrupo && cmd !== 'afk') checarAfk(sock, msg, from, sender, mentionedJid, ctx);

        if (await gerenciarJogos(sock, msg, from, cmd, partes, argTexto, sender, isAdmin, isDono, reply) !== null) return;
        if (isGrupo && await executarGrupo(sock, msg, from, cmd, partes, argTexto, sender, isAdmin, isBotAdmin, isDono, mentionedJid, ctx, reply) !== null) return;
        if (await gerenciarSuperCmds(sock, msg, from, cmd, partes, argTexto, sender, mentionedJid, ctx, reply) !== null) return;
        if (await executarMidia(sock, msg, from, cmd, partes, argTexto, reply) !== null) return;
        if (await executarExtras(sock, msg, from, cmd, partes, argTexto, sender, isDono, reply) !== null) return;
        if (await gerenciarNovos(sock, msg, from, cmd, partes, argTexto, sender, mentionedJid, ctx, reply) !== null) return;
        if (await gerenciarDiversao(sock, msg, from, cmd, partes, argTexto, sender, mentionedJid, ctx, reply) !== null) return;
    } catch (e) {
        console.error('Erro comando:', e);
        sock.sendMessage(from, { text: `⚠️ Erro: ${e.message}` }).catch(() => {});
    }
}

