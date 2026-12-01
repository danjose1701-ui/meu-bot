const { configBot, getMenus, getPrefixo, getFotoBot } = require('./config');
const { db, salvarDB } = require('./database');
const { executarGrupo, verificarModeracao } = require('./grupo');
const { gerenciarJogos } = require('./jogos');
const { downloadContentFromMessage } = require('baileys');

const donosLids = new Set(), cacheMeta = new Map(), afkMap = new Map();
const limparId = (j) => String(j || '').split('@').at(0).split(':').at(0).replace(/\D/g, '');
async function baixar(m, t) { const s = await downloadContentFromMessage(m, t); let b = Buffer.from([]); for await (const c of s) b = Buffer.concat([b, c]); return b; }

async function getMeta(sock, from) {
    const it = cacheMeta.get(from); if (it && Date.now() - it.ts < 60000) return it.data;
    const data = await sock.groupMetadata(from); cacheMeta.set(from, { data, ts: Date.now() }); return data;
}

function getCfg(from) {
    if (!db.grupos) db.grupos = {};
    if (!db.grupos[from]) db.grupos[from] = { antilink: false, antipalavrao: false, anti18: false, antisticker: false, bemvindo: false, despedida: false, trancarcall: false, privacidadeOn: false };
    return db.grupos[from];
}

async function responderComando(sock, msg) {
    const from = msg.key.remoteJid || ''; if (!from || from === 'status@broadcast') return;
    const reply = (txt) => sock.sendMessage(from, { text: txt }, msg.key.fromMe ? {} : { quoted: msg });
    try {
        const isGrupo = from.endsWith('@g.us');
        let m = msg.message?.ephemeralMessage?.message || msg.message?.viewOnceMessage?.message || msg.message || {};
        const texto = (m.conversation || m.extendedTextMessage?.text || m.imageMessage?.caption || m.videoMessage?.caption || '').trim();
        const sender = isGrupo ? (msg.key.participant || msg.key.participantAlt || from) : from;
        const sNum = limparId(sender), sAlt = limparId(msg.key.participantAlt || ''), bNum = limparId(sock.user?.id || ''), bLid = limparId(sock.user?.lid || '');
        if (bNum) donosLids.add(bNum); if (bLid) donosLids.add(bLid); if (msg.key.fromMe && sNum) donosLids.add(sNum);
        const donos = [...configBot.donos.map(limparId), bNum].filter(Boolean);
        let isDono = Boolean(msg.key.fromMe) || [sNum, sAlt].filter(Boolean).some(id => donos.includes(id) || donosLids.has(id));
        const cfg = isGrupo ? getCfg(from) : null;

        if (isGrupo && (cfg.antilink || cfg.antipalavrao || cfg.anti18 || cfg.antisticker) && await verificarModeracao(sock, msg, from, texto, sender, isDono)) return;
        const p = getPrefixo(); if (!texto.startsWith(p)) return;
        const partes = texto.slice(p.length).trim().split(/\s+/), cmd = (partes.shift() || '').toLowerCase(), arg = partes.join(' ').trim();
        if (!cmd) return;

        const ctx = m.extendedTextMessage?.contextInfo, men = ctx?.mentionedJid || [];
        let isAdmin = false, isBotAdmin = true;
        if (isGrupo) {
            try {
                const meta = await getMeta(sock, from);
                const pu = meta.participants.find(u => [limparId(u.id), limparId(u.lid), limparId(u.phoneNumber)].some(x => x && [sNum, sAlt].includes(x)));
                if (pu) { isAdmin = Boolean(pu.admin); if (donos.includes(limparId(pu.phoneNumber || pu.id))) isDono = true; }
                const pb = meta.participants.find(u => [limparId(u.id), limparId(u.lid), limparId(u.phoneNumber)].some(x => x && [bNum, bLid, ...donos].includes(x)));
                if (pb) isBotAdmin = Boolean(pb.admin);
            } catch {}
            if (db.gruposDesativados?.includes(from) && !isDono) return;
            if (cfg.privacidadeOn && !isDono && !isAdmin) return;
        }

        sock.sendMessage(from, { react: { text: '⚡', key: msg.key } }).catch(() => {});
        if (cmd === 'privacidade') { if (!isDono) return reply('👑 Apenas Dono.'); const md = (partes.at(0)||'').toLowerCase(); if (!['on','off'].includes(md)) return reply(`Use *${p}privacidade on/off*`); cfg.privacidadeOn = md==='on'; salvarDB(); return reply(md==='on'?'🔒 *Privacidade ON*':'🔓 *Privacidade OFF*'); }
        if (['setbemvindo','setdespedida','setprefixo','setfotobot'].includes(cmd)) {
            if (!isDono) return reply('👑 Apenas Dono/Hospedeiro.');
            if (cmd === 'setprefixo') { if (!arg) return reply('Ex: *!setprefixo .*'); db.prefixo = arg.at(0); salvarDB(); return reply(`✅ Prefixo: *${db.prefixo}*`); }
            if (cmd === 'setfotobot') { const im = m.imageMessage || ctx?.quotedMessage?.imageMessage; if (!im) return reply('Responda uma foto!'); const bf = await baixar(im, 'image'); await sock.updateProfilePicture(sock.user.id, bf).catch(()=>{}); db.fotoBotBase64 = bf.toString('base64'); salvarDB(); return reply('✅ Foto do Bot atualizada!'); }
            if (!arg) return reply('Digite o texto!'); if (cmd === 'setbemvindo') cfg.textoBemVindo = arg; else cfg.textoDespedida = arg; salvarDB(); return reply('✅ Texto salvo!');
        }
        if (cmd === 'listagrupo' || cmd === 'listagrupos') { if (!isDono) return reply('👑 Apenas Dono.'); const gps = Object.values(await sock.groupFetchAllParticipating()); db.cacheListaGrupos = gps.map(g=>({id:g.id,nome:g.subject})); salvarDB(); return reply(`👑 *GRUPOS (${gps.length}):*\n\n${gps.map((g,i)=>`${i+1}. *${g.subject}* — ${db.gruposDesativados?.includes(g.id)?'🔴 OFF':'🟢 ON'}`).join('\n')}`); }
        if (cmd === 'desativagp' || cmd === 'ativagp') { if (!isDono) return reply('👑 Apenas Dono.'); if (!db.gruposDesativados) db.gruposDesativados = []; const idx = parseInt(arg,10)-1, idG = db.cacheListaGrupos?.[idx]?.id || from; if (cmd==='desativagp') { if (!db.gruposDesativados.includes(idG)) db.gruposDesativados.push(idG); salvarDB(); return reply('🔴 *Grupo desativado!*'); } db.gruposDesativados = db.gruposDesativados.filter(x=>x!==idG); salvarDB(); return reply('🟢 *Grupo ativado!*'); }
        if (cmd === 'bcgeral') { if (!isDono && !isAdmin) return reply('🛡️ Apenas Admin/Dono.'); if (!arg) return reply('Ex: *!bcgeral Aviso*'); const gps = Object.values(await sock.groupFetchAllParticipating()); for (const g of gps) await sock.sendMessage(g.id, { text: `📢 *COMUNICADO GERAL*\n\n${arg}` }).catch(()=>{}); return reply(`✅ Enviado em *${gps.length}* grupos!`); }

        const cmdsAdm = ['ban','kick','add','promover','rebaixar','warn','apagar','abrir','fechar','mutar','trancarcall','anticall','bemvindo','despedida','marcar','todos','linkgp','resetlink','limpachat','limparchat'];
        if ((cmd.startsWith('anti') || cmdsAdm.includes(cmd)) && !isAdmin && !isDono) return reply('🛡️ *ACESSO NEGADO!*');

        const menus = getMenus(), mp = { menu:menus.principal, help:menus.principal, menuadmin:menus.admin, menugrupo:menus.grupo, menugp:menus.grupo, menujogo:menus.jogo, menuplay:menus.play, menuferramentas:menus.ferramentas, menueconomia:menus.economia, menudiversao:menus.diversao, menuinfo:menus.info, menudono:menus.dono };
        if (mp[cmd]) {
            if ((cmd==='menudono'&&!isDono) || (cmd==='menuadmin'&&!isAdmin&&!isDono)) return reply('🛡️ *ACESSO NEGADO!*');
            const img = db.fotoBotBase64 ? Buffer.from(db.fotoBotBase64, 'base64') : { url: getFotoBot() };
            try { return await sock.sendMessage(from, { image: img, caption: mp[cmd] }, msg.key.fromMe ? {} : { quoted: msg }); } catch { return reply(mp[cmd]); }
        }

        if (cmd === 'ping') { const t = Date.now(); const x = await reply('🏓...'); return sock.sendMessage(from, { text: `🏓 *PONG!* ${Date.now()-t}ms` }, { quoted: x }); }
        if (cmd === 'infbot') { const gps = Object.values(await sock.groupFetchAllParticipating()); return reply(`ℹ️ *${configBot.nome}*\n🔓 Abertos: ${gps.filter(g=>!g.announce).length}\n🔒 Fechados: ${gps.filter(g=>g.announce).length}`); }
        if (cmd === 's' || cmd === 'sticker') { const im = m.imageMessage || ctx?.quotedMessage?.imageMessage || m.videoMessage || ctx?.quotedMessage?.videoMessage; if (!im) return reply('Envie/responda foto ou vídeo!'); return sock.sendMessage(from, { sticker: await baixar(im, (m.imageMessage||ctx?.quotedMessage?.imageMessage)?'image':'video') }); }
        if (cmd === 'toimg') { const st = ctx?.quotedMessage?.stickerMessage; if (!st) return reply('Responda um sticker!'); return sock.sendMessage(from, { image: await baixar(st, 'sticker') }); }
        if (cmd === 'tts') { if (!arg) return reply('Ex: *!tts Olá*'); return sock.sendMessage(from, { audio: { url: `https://google.com{encodeURIComponent(arg.slice(0,200))}&tl=pt&client=tw-ob` }, mimetype: 'audio/mp4', ptt: true }); }
        if (cmd === 'ia') { if (!arg) return reply('Ex: *!ia Angola*'); const r = await fetch(`https://wikipedia.org{encodeURIComponent(arg)}`); const d = r.ok ? await r.json() : {}; return reply(`🤖 ${d.extract || 'Sem resultados.'}`); }
        if (cmd === 'traduzir') { if (partes.length < 2) return reply('Ex: *!traduzir en Bom dia*'); const l = partes.shift(), r = await fetch(`https://googleapis.com{l}&dt=t&q=${encodeURIComponent(partes.join(' '))}`), d = await r.json(); return reply(`🌐 ${d?.at(0)?.map(x=>x.at(0)).join('')}`); }
        if (cmd === 'clima') { const r = await fetch(`https://wttr.in{encodeURIComponent(arg||'Luanda')}?format=3`); return reply(`☀️ ${await r.text()}`); }
        if (cmd === 'calcular') { const e = arg.replace(/[^0-9+\-*/().%\s]/g, ''); return e ? reply(`🧮 *${Function(`"use strict";return(${e})`)()}*`) : reply('Ex: *!calcular 10*5*'); }
        if (cmd === 'qr') { return arg ? sock.sendMessage(from, { image: { url: `https://qrserver.com{encodeURIComponent(arg)}` } }) : reply('Ex: *!qr texto*'); }
       } catch (e) { sock.sendMessage(from, { text: 'Erro: ' + e.message }).catch(() => {}); }
}
module.exports = { responderComando, getCfg };
