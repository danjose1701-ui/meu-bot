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
const timersAutoPv = new Map();
const historicoAutoPv = new Map();

const limparId = (jid) => (jid || '').split('@').at(0).split(':').at(0).replace(/\D/g, '');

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

function obterEmojiReacao(cmd) {
    if (cmd.startsWith('menu') || cmd === 'help') return '⚡';
    if (['ban', 'add', 'promover', 'rebaixar', 'warn', 'apagar', 'abrir', 'fechar', 'mutar', 'trancarcall'].includes(cmd) || cmd.startsWith('anti')) return '🛡️';
    if (['quiz', 'matematica', 'charada', 'adivinha', 'resposta', 'parar', 'rank', 'matamata', 'velha', 'batalha', 'ppt', 'dado', 'moeda'].includes(cmd)) return '🎮';
    if (['s', 'sticker', 'toimg', 'ia', 'meta', 'tts', 'wiki', 'traduzir', 'clima', 'calcular', 'qr', 'encurtar'].includes(cmd)) return '🤖';
    if (['saldo', 'diario', 'trabalhar', 'pix', 'apostar'].includes(cmd)) return '💰';
    if (['privacidade', 'autopv', 'setautopv', 'listagrupos', 'ativargp', 'desativargp', 'bcgeral', 'silenciar', 'bloquear'].includes(cmd)) return '👑';
    return '✨';
}

async function checarAutoPv(sock, msg) {
    const from = msg.key.remoteJid || '';
    if (!from || from.endsWith('@g.us') || from === 'status@broadcast') return;
    if (!db.autoPvAtivo) return;

    if (msg.key.fromMe) {
        if (timersAutoPv.has(from)) {
            clearTimeout(timersAutoPv.get(from));
            timersAutoPv.delete(from);
        }
        return;
    }

    const agora = Date.now();
    const ultimo = historicoAutoPv.get(from) || 0;
    if (agora - ultimo < 30 * 60 * 1000) return;

    if (timersAutoPv.has(from)) clearTimeout(timersAutoPv.get(from));
    const timer = setTimeout(async () => {
        timersAutoPv.delete(from);
        historicoAutoPv.set(from, Date.now());
        const textoPv = db.textoAutoPv || '🤖 *ASSISTENTE AUTOMÁTICO DO HOSPEDEIRO*\n\nOlá! O proprietário não está disponível no momento para responder no privado. Assim que ficar online, ele retornará sua mensagem!';
        await sock.sendMessage(from, { text: textoPv }, { quoted: msg }).catch(() => {});
    }, 15000);

    timersAutoPv.set(from, timer);
}

async function responderComando(sock, msg) {
    try {
        const from = msg.key.remoteJid || '';
        if (!from || from === 'status@broadcast') return;
        const isGrupo = from.endsWith('@g.us');

        const m = msg.message || {};
        const texto = (
            m.conversation ||
            m.extendedTextMessage?.text ||
            m.imageMessage?.caption ||
            m.videoMessage?.caption ||
            ''
        ).trim();

        const sender = isGrupo ? (msg.key.participant || from) : from;
        const senderNum = limparId(sender);
        const botNum = limparId(sock.user?.id || '');
        const botLid = limparId(sock.user?.lid || '');

        if (msg.key.fromMe && senderNum) donosLids.add(senderNum);
        const isDono = Boolean(msg.key.fromMe) || configBot.donos.includes(senderNum) || donosLids.has(senderNum);

        if (isGrupo && typeof verificarModeracao === 'function') {
            const bloqueado = await verificarModeracao(sock, msg, from, texto, sender, isDono, getCfg(from));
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

        // Reação automática com emoji correspondente ao comando
        sock.sendMessage(from, { react: { text: obterEmojiReacao(cmd), key: msg.key } }).catch(() => {});

        // Comandos exclusivos do Dono / Hospedeiro
        if (cmd === 'privacidade') {
            if (!isDono) return reply('👑 Apenas o *Hospedeiro / Dono* pode alterar a privacidade.');
            const modo = (partes.at(0) || '').toLowerCase();
            if (!['on', 'off'].includes(modo)) return reply(`Use: *${p}privacidade on* (bloqueia membros neste grupo — só o Hospedeiro usa) ou *${p}privacidade off* (libera comandos públicos aos membros).`);
            if (isGrupo) {
                getCfg(from).privacidadeOn = (modo === 'on');
                salvarDB();
                return reply(modo === 'on'
                    ? '🔒 *PRIVACIDADE ON NESTE GRUPO!*\nO bot parou de operar para todos os membros comuns e responderá *apenas ao Hospedeiro* neste grupo.'
                    : '🔓 *PRIVACIDADE OFF NESTE GRUPO!*\nO bot voltou a funcionar para os membros nos menus e comandos que não exigem ADM.');
            } else {
                db.privacidadeGlobal = (modo === 'on');
                salvarDB();
                return reply(`👑 Privacidade global definida para *${modo.toUpperCase()}*.`);
            }
        }

        if (cmd === 'autopv') {
            if (!isDono) return reply('👑 Comando exclusivo do *Hospedeiro / Dono*.');
            const st = (partes.at(0) || '').toLowerCase();
            if (!['on', 'off'].includes(st)) return reply(`Use: *${p}autopv on* ou *${p}autopv off*`);
            db.autoPvAtivo = (st === 'on');
            salvarDB();
            return reply(`🤖 *AUTO-RESPOSTA NO PV DO HOSPEDEIRO:* ${st === 'on' ? '✅ ATIVADA (responde após 15s sem resposta)' : '❌ DESATIVADA'}`);
        }

        if (cmd === 'setautopv') {
            if (!isDono) return reply('👑 Comando exclusivo do *Hospedeiro / Dono*.');
            if (!argTexto) return reply(`Ex: *${p}setautopv Olá! Estou ocupado no momento, respondo já.*`);
            db.textoAutoPv = argTexto;
            salvarDB();
            return reply('✅ Mensagem automática do PV atualizada com sucesso!');
        }

        // Checagem de permissão de Grupo: Bot precisa ser ADM & Privacidade ON bloqueia membros
        let isAdmin = false;
        let isBotAdmin = false;
        if (isGrupo) {
            if (db.gruposDesativados && db.gruposDesativados.includes(from) && !isDono && cmd !== 'ativargp') return;
            const cfgGrupo = getCfg(from);
            if (cfgGrupo.privacidadeOn && !isDono) return;

            try {
                const meta = await sock.groupMetadata(from);
                const partUser = meta.participants.find(u => [limparId(u.id), limparId(u.lid), limparId(u.phoneNumber)].includes(senderNum));
                isAdmin = Boolean(partUser && (partUser.admin === 'admin' || partUser.admin === 'superadmin'));

                const partBot = meta.participants.find(u => [limparId(u.id), limparId(u.lid), limparId(u.phoneNumber)].some(x => x && (x === botNum || x === botLid)));
                isBotAdmin = Boolean(partBot && (partBot.admin === 'admin' || partBot.admin === 'superadmin'));
            } catch {}

            // O bot só responde nos grupos se for ADM (exceto para o Hospedeiro/Dono)
            if (!isBotAdmin && !isDono) return;
        }

        // Prioridade rígida nos comandos anti... e administrativos (apenas Admins ou Hospedeiro/Dono)
        const cmdsAdminOnly = ['ban', 'add', 'promover', 'rebaixar', 'warn', 'apagar', 'abrir', 'fechar', 'mutar', 'trancarcall', 'bemvindo', 'setbemvindo', 'setdespedida', 'setpromover', 'setrebaixar', 'marcar', 'tagall', 'todos', 'bc', 'linkgp', 'resetlink', 'sorteio'];
        if ((cmd.startsWith('anti') || cmdsAdminOnly.includes(cmd)) && !isAdmin && !isDono) {
            return reply('🛡️ *ACESSO NEGADO!* Este comando exige privilégios de *Administrador* ou *Hospedeiro*.');
        }

        // Menus tecnológicos com imagem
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
