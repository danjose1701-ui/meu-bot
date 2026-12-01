const { downloadContentFromMessage } = require('baileys');
const { db, salvarDB } = require('./database');
const { configBot } = require('./config');

const limparId = (j) => String(j || '').split('@').at(0).split(':').at(0).replace(/\D/g, '');

async function baixarMidia(msgObj, tipo) {
    const stream = await downloadContentFromMessage(msgObj, tipo);
    let buf = Buffer.from([]);
    for await (const chunk of stream) buf = Buffer.concat([buf, chunk]);
    return buf;
}

async function executarTodosMenus(sock, msg, from, cmd, partes, argTexto, sender, isAdmin, isDono, mentionedJid, ctx, reply) {
    if (!db.eco) db.eco = {};
    if (!db.gruposDesativados) db.gruposDesativados = [];
    const idUser = limparId(sender);

    // --- MENU DONO ---
    if (cmd === 'listagrupos') {
        if (!isDono) return reply('👑 Apenas o *Dono* pode listar os grupos.');
        const grupos = await sock.groupFetchAllParticipating();
        const lista = Object.values(grupos);
        if (!lista.length) return reply('📭 O bot não está em nenhum grupo.');
        const txt = lista.map((g, i) => `${i + 1}. *${g.subject}*\n   🆔 \`${g.id}\` | 👥 ${g.participants.length} membros`).join('\n\n');
        return reply(`👑 *GRUPOS ATIVOS (${lista.length}):*\n\n${txt}`);
    }
    if (cmd === 'ativargp') {
        if (!isDono) return reply('👑 Apenas o *Dono*.');
        db.gruposDesativados = db.gruposDesativados.filter(id => id !== from);
        salvarDB();
        return reply('✅ *Bot ATIVADO neste grupo!*');
    }
    if (cmd === 'desativargp') {
        if (!isDono) return reply('👑 Apenas o *Dono*.');
        if (!db.gruposDesativados.includes(from)) db.gruposDesativados.push(from);
        salvarDB();
        return reply('⛔ *Bot DESATIVADO neste grupo!* (Use *!ativargp* para reativar)');
    }
    if (cmd === 'bcgeral') {
        if (!isDono) return reply('👑 Apenas o *Dono*.');
        if (!argTexto) return reply('Ex: *!bcgeral Aviso importante a todos os grupos!*');
        const grupos = Object.values(await sock.groupFetchAllParticipating());
        let env = 0;
        for (const g of grupos) {
            try {
                await sock.sendMessage(g.id, { text: `╭━━〔 👑 *AVISO GLOBAL DO HOSPEDEIRO* 〕━━╮\n\n${argTexto}\n\n╰━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━╯` });
                env++;
            } catch {}
        }
        return reply(`✅ Comunicado enviado para *${env}* grupo(s)!`);
    }

    // --- MENU INFO ---
    if (cmd === 'ping') {
        const inicio = Date.now();
        const m = await reply('🏓 Calculando latência...');
        const ms = Date.now() - inicio;
        return sock.sendMessage(from, { text: `🏓 *PONG!*\n⚡ *Velocidade:* ${ms}ms\n🤖 *Sistema:* ${configBot.nome}\n🟢 *Status:* Online 24/7` }, { quoted: m });
    }
    if (cmd === 'botinfo' || cmd === 'dono') {
        const up = Math.floor(process.uptime() / 60);
        return reply(`🤖 *INFORMAÇÕES DO SISTEMA*\n\n➣ *Nome:* ${configBot.nome}\n➣ *Prefixo:* [ ${configBot.prefixo} ]\n➣ *Tempo Online:* ${up} minuto(s)\n➣ *Hospedeiro:* +${(configBot.donos || []).at(0) || 'Admin'}`);
    }

    // --- MENU PLAY / MÍDIA ---
    if (cmd === 's' || cmd === 'sticker') {
        const raw = msg.message?.ephemeralMessage?.message || msg.message || {};
        const quoted = raw.extendedTextMessage?.contextInfo?.quotedMessage || {};
        const imgMsg = raw.imageMessage || quoted.imageMessage;
        const vidMsg = raw.videoMessage || quoted.videoMessage;
        if (!imgMsg && !vidMsg) return reply('🖼️ Envie ou responda a uma *foto* ou *vídeo curto* com *!s*!');
        const buf = await baixarMidia(imgMsg || vidMsg, imgMsg ? 'image' : 'video');
        return sock.sendMessage(from, { sticker: buf }, msg.key.fromMe ? {} : { quoted: msg });
    }
    if (cmd === 'toimg') {
        const raw = msg.message?.ephemeralMessage?.message || msg.message || {};
        const stk = raw.extendedTextMessage?.contextInfo?.quotedMessage?.stickerMessage;
        if (!stk) return reply('📸 Responda a uma *figurinha* com *!toimg*!');
        const buf = await baixarMidia(stk, 'sticker');
        return sock.sendMessage(from, { image: buf, caption: '✅ Figurinha convertida!' }, msg.key.fromMe ? {} : { quoted: msg });
    }
    if (cmd === 'tts') {
        if (!argTexto) return reply('🔊 Ex: *!tts Olá pessoal do grupo!*');
        const urlTts = `https://google.com{encodeURIComponent(argTexto.slice(0, 200))}&tl=pt&client=tw-ob`;
        return sock.sendMessage(from, { audio: { url: urlTts }, mimetype: 'audio/mp4', ptt: true }, msg.key.fromMe ? {} : { quoted: msg });
    }

    // --- MENU FERRAMENTAS ---
    if (cmd === 'calcular' || cmd === 'calc') {
        if (!argTexto) return reply('🧮 Ex: *!calcular 25 * 4 + 10*');
        const expr = argTexto.replace(/[^0-9+\-*/().%\s]/g, '');
        if (!expr) return reply('Expressão inválida.');
        const res = Function(`"use strict"; return (${expr})`)();
        return reply(`🧮 *Resultado:* ${expr} = *${res}*`);
    }
    if (cmd === 'qr') {
        if (!argTexto) return reply('📱 Ex: *!qr https://google.com*');
        const qrUrl = `https://qrserver.com{encodeURIComponent(argTexto)}`;
        return sock.sendMessage(from, { image: { url: qrUrl }, caption: `📱 *QR Code gerado para:*\n${argTexto}` }, msg.key.fromMe ? {} : { quoted: msg });
    }
    if (cmd === 'traduzir') {
        if (!argTexto) return reply('🌐 Ex: *!traduzir Hello my friend*');
        const r = await fetch(`https://googleapis.com{encodeURIComponent(argTexto)}`);
        const d = await r.json();
        const trad = d?.at(0)?.map(x => x.at(0)).join('') || 'Erro ao traduzir.';
        return reply(`🌐 *Tradução (PT):*\n\n${trad}`);
    }
    if (cmd === 'clima') {
        const cidade = argTexto || 'Luanda';
        const r = await fetch(`https://wttr.in{encodeURIComponent(cidade)}?format=3`);
        const txt = await r.text();
        return reply(`☀️ *Clima agora:*\n${txt}`);
    }

    // --- MENU ECONOMIA ---
    if (['saldo', 'diario', 'trabalhar', 'pix', 'apostar'].includes(cmd)) {
        if (!db.eco[sender]) db.eco[sender] = { saldo: 500, ultimoDiario: 0, ultimoTrab: 0 };
        const conta = db.eco[sender];
        if (cmd === 'saldo') return reply(`💰 *CARTEIRA DE @${idUser}*\n\n💵 *Saldo:* ${conta.saldo} Kz`);
        if (cmd === 'diario') {
            if (Date.now() - conta.ultimoDiario < 86400000) return reply('⏳ Você já resgatou seu bônus diário hoje! Volte amanhã.');
            conta.saldo += 1000; conta.ultimoDiario = Date.now(); salvarDB();
            return reply(`🎁 *BÔNUS DIÁRIO!* Você recebeu *+1.000 Kz*!\n💵 *Novo saldo:* ${conta.saldo} Kz`);
        }
        if (cmd === 'trabalhar') {
            if (Date.now() - conta.ultimoTrab < 60000) return reply('⏳ Descanse 1 minuto antes de trabalhar novamente!');
            const ganho = Math.floor(Math.random() * 400) + 150;
            conta.saldo += ganho; conta.ultimoTrab = Date.now(); salvarDB();
            return reply(`💼 Você trabalhou duro e ganhou *+${ganho} Kz*!\n💵 *Saldo atual:* ${conta.saldo} Kz`);
        }
        if (cmd === 'apostar') {
            const val = parseInt(argTexto, 10);
            if (!val || val <= 0 || val > conta.saldo) return reply(`🎰 Digite um valor válido até *${conta.saldo} Kz*! Ex: *!apostar 200*`);
            const ganhou = Math.random() < 0.5;
            conta.saldo += ganhou ? val : -val; salvarDB();
            return reply(ganhou ? `🎉 *GANHOU!* +${val} Kz | Saldo: *${conta.saldo} Kz*` : `💸 *PERDEU!* -${val} Kz | Saldo: *${conta.saldo} Kz*`);
        }
        if (cmd === 'pix') {
            const alvo = (Array.isArray(mentionedJid) ? mentionedJid.at(0) : null) || ctx?.participant;
            const val = parseInt(partes.find(x => /^\d+$/.test(x)) || '0', 10);
            if (!alvo || alvo === sender || val <= 0 || val > conta.saldo) return reply('💸 Ex: *!pix @user 300*');
            if (!db.eco[alvo]) db.eco[alvo] = { saldo: 500, ultimoDiario: 0, ultimoTrab: 0 };
            conta.saldo -= val; db.eco[alvo].saldo += val; salvarDB();
            return sock.sendMessage(from, { text: `💸 *TRANSFERÊNCIA REALIZADA!*\n@${idUser} enviou *${val} Kz* para @${limparId(alvo)}!`, mentions: [sender, alvo] });
        }
    }

    // --- MENU DIVERSÃO ---
    if (cmd === 'ppt') {
        const esc = (argTexto || '').toLowerCase();
        const opcoes = ['pedra', 'papel', 'tesoura'];
        if (!opcoes.includes(esc)) return reply('✊✋✌️ Use: *!ppt pedra*, *!ppt papel* ou *!ppt tesoura*');
        const botEsc = opcoes[Math.floor(Math.random() * 3)];
        let res = '🤝 *EMPATE!*';
        if ((esc === 'pedra' && botEsc === 'tesoura') || (esc === 'papel' && botEsc === 'pedra') || (esc === 'tesoura' && botEsc === 'papel')) res = '🎉 *VOCÊ VENCEU!*';
        else if (esc !== botEsc) res = '🤖 *EU VENCI!*';
        return reply(`Você: *${esc.toUpperCase()}*\nBot: *${botEsc.toUpperCase()}*\n\n${res}`);
    }
    if (cmd === 'ship') {
        const m1 = mentionedJid.at(0), m2 = mentionedJid.at(1) || sender;
        if (!m1) return reply('💘 Marque alguém! Ex: *!ship @user*');
        const pct = Math.floor(Math.random() * 101);
        return sock.sendMessage(from, { text: `💘 *MEDIDOR DE AMOR*\n\n@${limparId(m1)} ❤️ @${limparId(m2)}\n📊 *Compatibilidade:* *${pct}%*`, mentions: [m1, m2] });
    }
    if (cmd === 'piada') {
        const piadas = [
            'O que o zero disse para o oito? Belo cinto!',
            'Por que o livro de matemática se suicidou? Porque tinha muitos problemas.',
            'Qual é o cúmulo da rapidez? Fechar a gaveta e jogar a chave lá dentro!'
        ];
        return reply(`😂 *PIADA:*\n\n${piadas[Math.floor(Math.random() * piadas.length)]}`);
    }

    return null;
}

module.exports = { executarTodosMenus };
