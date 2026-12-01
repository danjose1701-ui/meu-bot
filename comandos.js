const { configBot, getMenus, getPrefixo, getFotoBot } = require('./config');
const { db, salvarDB } = require('./database');
const { executarGrupo, verificarModeracao } = require('./grupo');
const { gerenciarJogos } = require('./jogos');
const { executarTodosMenus, checarAfk } = require('./extras_core');

const donosLids = new Set();
const cacheMeta = new Map();
const limparId = (j) => String(j || '').split('@').at(0).split(':').at(0).replace(/\D/g, '');

async function getMetaRapida(sock, from) {
    const agora = Date.now(), item = cacheMeta.get(from);
    if (item && agora - item.ts < 60000) return item.data;
    const data = await sock.groupMetadata(from);
    cacheMeta.set(from, { data, ts: agora });
    return data;
}

function getCfg(from) {
    if (!db.grupos) db.grupos = {};
    if (!db.grupos[from]) db.grupos[from] = { antilink: false, antipalavrao: false, anti18: false, antisticker: false, bemvindo: false, despedida: false, trancarcall: false, privacidadeOn: false };
    return db.grupos[from];
}

async function responderComando(sock, msg) {
    const from = msg.key.remoteJid || '';
    if (!from || from === 'status@broadcast') return;
    const reply = (txt) => sock.sendMessage(from, { text: txt }, msg.key.fromMe ? {} : { quoted: msg });
    try {
        const isGrupo = from.endsWith('@g.us');
        let m = msg.message?.ephemeralMessage?.message || msg.message?.viewOnceMessage?.message || msg.message?.viewOnceMessageV2?.message || msg.message || {};
        const texto = (m.conversation || m.extendedTextMessage?.text || m.imageMessage?.caption || m.videoMessage?.caption || m.documentMessage?.caption || '').trim();
        const sender = isGrupo ? (msg.key.participant || msg.key.participantAlt || from) : from;
        const senderNum = limparId(sender), senderAltNum = limparId(msg.key.participantAlt || '');
        const botNum = limparId(sock.user?.id || ''), botLid = limparId(sock.user?.lid || '');
        if (botNum) donosLids.add(botNum);
        if (botLid) donosLids.add(botLid);
        if (msg.key.fromMe && senderNum) donosLids.add(senderNum);

        const listaDonos = [...configBot.donos.map(limparId), botNum].filter(Boolean);
        const idsSender = [senderNum, senderAltNum].filter(Boolean);
        let isDono = Boolean(msg.key.fromMe) || idsSender.some(id => listaDonos.includes(id) || donosLids.has(id));
        const cfgGrupo = isGrupo ? getCfg(from) : null;

        if (isGrupo && (cfgGrupo.antilink || cfgGrupo.antipalavrao || cfgGrupo.anti18 || cfgGrupo.antisticker)) {
            if (await verificarModeracao(sock, msg, from, texto, sender, isDono)) return;
        }

        const p = getPrefixo();
        if (!texto.startsWith(p)) return;
        const partes = texto.slice(p.length).trim().split(/\s+/);
        const cmd = (partes.shift() || '').toLowerCase();
        const argTexto = partes.join(' ').trim();
        if (!cmd) return;

        const ctx = m.extendedTextMessage?.contextInfo, mentionedJid = ctx?.mentionedJid || [];
        let isAdmin = false, isBotAdmin = true;

        if (isGrupo) {
            try {
                const meta = await getMetaRapida(sock, from);
                const partUser = meta.participants.find(u => [limparId(u.id), limparId(u.lid), limparId(u.phoneNumber)].some(x => x && idsSender.includes(x)));
                if (partUser) { isAdmin = (partUser.admin === 'admin' || partUser.admin === 'superadmin'); if (listaDonos.includes(limparId(partUser.phoneNumber || partUser.id))) isDono = true; }
                const idsBot = [botNum, botLid, ...listaDonos].filter(Boolean);
                const partBot = meta.participants.find(u => [limparId(u.id), limparId(u.lid), limparId(u.phoneNumber)].some(x => x && idsBot.includes(x)));
                if (partBot) isBotAdmin = (partBot.admin === 'admin' || partBot.admin === 'superadmin');
            } catch {}

            if (db.gruposDesativados?.includes(from) && !isDono) return;
            if (cfgGrupo.privacidadeOn && !isDono && !isAdmin) return;
        }

        sock.sendMessage(from, { react: { text: '⚡', key: msg.key } }).catch(() => {});

        if (cmd === 'privacidade') {
            if (!isDono) return reply('👑 Apenas o *Dono ou Hospedeiro* pode alterar a privacidade.');
            const modo = (partes.at(0) || '').toLowerCase();
            if (!['on','off'].includes(modo)) return reply(`Use: *${p}privacidade on* ou *${p}privacidade off*`);
            if (isGrupo) { cfgGrupo.privacidadeOn = (modo === 'on'); salvarDB(); return reply(modo === 'on' ? '🔒 *PRIVACIDADE LIGADA:* Apenas Dono, Hospedeiro e Admins usam o bot.' : '🔓 *PRIVACIDADE DESLIGADA:* Membros podem abrir menus públicos.'); }
            return reply('Use dentro de um grupo.');
        }

        const cmdsAdminOnly = ['ban','kick','add','promover','rebaixar','warn','advertir','apagar','abrir','fechar','mutar','trancarcall','anticall','bemvindo','despedida','marcar','tagall','todos','linkgp','resetlink','limpachat','limpargrupo','limparchat','limpatela'];
        if ((cmd.startsWith('anti') || cmdsAdminOnly.includes(cmd)) && !isAdmin && !isDono) return reply('🛡️ *ACESSO NEGADO!* Exclusivo para *Admins, Hospedeiro ou Dono*.');

        const menus = getMenus();
        const mapaMenus = { menu: menus.principal, help: menus.principal, menuadmin: menus.admin, menugrupo: menus.grupo, menugp: menus.grupo, menujogo: menus.jogo, menuplay: menus.play, menuferramentas: menus.ferramentas, menuferramental: menus.ferramentas, menueconomia: menus.economia, menudiversao: menus.diversao, menuinfo: menus.info, menudono: menus.dono };
        if (mapaMenus[cmd]) {
            if (cmd === 'menudono' && !isDono) return reply('👑 *ACESSO NEGADO!* Menu exclusivo do *Dono ou Hospedeiro*.');
            if (cmd === 'menuadmin' && !isAdmin && !isDono) return reply('🛡️ *ACESSO NEGADO!* Apenas *Admins, Hospedeiro ou Dono* podem abrir o Menu Admin.');
            const imgOpt = db.fotoBotBase64 ? Buffer.from(db.fotoBotBase64, 'base64') : { url: getFotoBot() };
            try { return await sock.sendMessage(from, { image: imgOpt, caption: mapaMenus[cmd] }, msg.key.fromMe ? {} : { quoted: msg }); }
            catch { return reply(mapaMenus[cmd]); }
        }

        if (isGrupo && cmd !== 'afk') checarAfk(sock, msg, from, sender, mentionedJid, ctx);
        if (await gerenciarJogos(sock, msg, from, cmd, partes, argTexto, sender, isAdmin, isDono, reply) !== null) return;
        if (isGrupo && await executarGrupo(sock, msg, from, cmd, partes, argTexto, sender, isAdmin, isBotAdmin, isDono, mentionedJid, ctx, reply) !== null) return;
        if (await executarTodosMenus(sock, msg, from, cmd, partes, argTexto, sender, isAdmin, isDono, mentionedJid, ctx, reply) !== null) return;
    } catch (e) { console.error('Erro comando:', e); }
}

module.exports = { responderComando, getCfg };
