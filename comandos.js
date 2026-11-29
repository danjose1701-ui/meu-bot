const { downloadContentFromMessage } = require('@whiskeysockets/baileys');
const { configBot, gerarImagemMenu } = require('./config');
const { getMenus } = require('./menus');
const { executarExtras, limparPartidas } = require('./extras');
const { executarMidia, streamParaBuffer } = require('./midia');
const { executarGrupo, getCfg, limparId } = require('./grupo');
const { gerenciarMataMata } = require('./matamata');
const { gerenciarVelha } = require('./velha');
const { gerenciarEconomia } = require('./economia');
const { gerenciarDiversao } = require('./diversao');
const { gerenciarNovos } = require('./novos');
const { gerenciarSuperCmds, checarAfk } = require('./supercmds');
const { db, salvarDB } = require('./database');

const floodMap = new Map();
const listaOfensas = ['palavra1', 'palavra2', 'palavra3'];
const listaAdulto = ['termo1', 'termo2', 'termo3'];
const normalizarTexto = (t) => (t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

async function responderComando(sock, msg) {
    try {
        const from = msg.key.remoteJid;
        if (!from || from === 'status@broadcast') return;
        const m = msg.message || {};
        const texto = m.conversation || m.extendedTextMessage?.text || m.imageMessage?.caption || m.videoMessage?.caption || m.documentMessage?.caption || '';
        const textoLimpo = normalizarTexto(texto);
        if (msg.key.fromMe && !texto.startsWith(configBot.prefixo)) return;

        const botNum = limparId(sock.user?.id);
        const botLid = limparId(sock.user?.lid);
        const sender = msg.key.fromMe ? (botNum + '@s.whatsapp.net') : (msg.key.participant || from);
        const senderId = limparId(sender);
        const senderAltId = limparId(msg.key.participantAlt || msg.key.remoteJidAlt);

        const isDonoOuHost = configBot.donosLids.has(senderId) || (senderAltId && configBot.donosLids.has(senderAltId)) || senderId === botNum || senderId === botLid || msg.key.fromMe;
        const isGrupo = from.endsWith('@g.us');
        if (!db.gruposDesativados) db.gruposDesativados = [];

        if (isDonoOuHost && senderId) configBot.donosLids.add(senderId);
        if (configBot.privacidade && !isDonoOuHost) return;
        if (!isDonoOuHost && db.bloqueados.includes(senderId)) return;

        // Se o grupo estiver desativado pelo Dono, ignora membros comuns (mas continua ouvindo o Dono)
        if (isGrupo && db.gruposDesativados.includes(from) && !isDonoOuHost) return;

        if (isGrupo && !isDonoOuHost && db.silenciados.includes(`${from}:${senderId}`)) { await sock.sendMessage(from, { delete: msg.key }); return; }

        let isAdmin = isDonoOuHost;
        if (isGrupo && !db.gruposDesativados.includes(from)) {
            if (!db.contagemMsgs[from]) db.contagemMsgs[from] = {};
            db.contagemMsgs[from][senderId] = (db.contagemMsgs[from][senderId] || 0) + 1;
            if (db.contagemMsgs[from][senderId] % 5 === 0) salvarDB();

            const meta = await sock.groupMetadata(from);
            const admins = meta.participants.filter(p => Boolean(p.admin));
            const adminIds = admins.flatMap(p => [limparId(p.id), limparId(p.lid), limparId(p.phoneNumber)]).filter(Boolean);
            isAdmin = adminIds.includes(senderId) || (senderAltId && adminIds.includes(senderAltId)) || isDonoOuHost;
            const botEhAdmin = adminIds.includes(botNum) || (botLid && adminIds.includes(botLid));

            if (!msg.key.fromMe && botEhAdmin) {
                const cfg = getCfg(from);
                if (!isAdmin && cfg.antiflood) {
                    const keyF = `${from}:${senderId}`;
                    const reg = floodMap.get(keyF) || { count: 0, time: Date.now() };
                    reg.count = (Date.now() - reg.time < 4000) ? reg.count + 1 : 1;
                    reg.time = Date.now();
                    floodMap.set(keyF, reg);
                    if (reg.count >= 5) { await sock.sendMessage(from, { delete: msg.key }); return; }
                }
                if (!isAdmin && cfg.antisticker && m.stickerMessage) { await sock.sendMessage(from, { delete: msg.key }); return; }
                const temLink = /(https?:\/\/|www\.|chat\.whatsapp\.com|wa\.me)/i.test(texto);
                const temPalavrao = cfg.antipalavrao && listaOfensas.some(p => textoLimpo.includes(p));
                const tem18 = cfg.anti18 && listaAdulto.some(p => textoLimpo.includes(p));

                if (!isAdmin && cfg.antilink && temLink) { await sock.sendMessage(from, { delete: msg.key }); await sock.groupParticipantsUpdate(from, [sender], 'remove'); return; }
                if (!isAdmin && (tem18 || temPalavrao)) { await sock.sendMessage(from, { delete: msg.key }); await sock.groupParticipantsUpdate(from, [sender], 'remove'); return; }
            }
        }

        const reply = (t) => sock.sendMessage(from, { text: t }, { quoted: msg });
        const ctx = m.extendedTextMessage?.contextInfo;
        const mentionedJid = ctx?.mentionedJid || [];
        const ehComando = texto.startsWith(configBot.prefixo);
        const partes = ehComando ? texto.slice(configBot.prefixo.length).trim().split(/ +/) : [];
        const cmd = ehComando ? partes.shift().toLowerCase() : '';
        const argTexto = partes.join(' ');

        if (await gerenciarVelha(sock, msg, from, texto, cmd, sender, mentionedJid, reply) !== null) return;
        if (await gerenciarMataMata(sock, msg, from, texto, cmd, partes, sender, isAdmin, mentionedJid, ctx, reply) !== null) return;
        if (!ehComando) return;

        if (await executarExtras(sock, from, msg, cmd, partes, argTexto, sender, mentionedJid, reply) !== null) return; if (isGrupo && cmd !== "afk") checarAfk(sock, msg, from, sender, mentionedJid, ctx); if (await gerenciarSuperCmds(sock, msg, from, cmd, partes, argTexto, sender, mentionedJid, ctx, reply) !== null) return; if (await executarMidia(sock, msg, from, cmd, partes, argTexto, reply) !== null) return; const menus = getMenus();
        if (cmd === 'menu' || cmd === 'help') return sock.sendMessage(from, { image: await gerarImagemMenu(), caption: menus.menuPrincipal }, { quoted: msg });
        if (cmd === 'menuinfo') return reply(menus.menuInfo);
        if (cmd === 'menuadmin') return reply(menus.menuAdmin);
        if (cmd === 'menugrupo') return reply(menus.menuGrupo);
        if (cmd === 'menuplay') return reply(menus.menuPlay);
        if (cmd === 'menujogo' || cmd === 'menujogos') return reply(menus.menuJogos);
        if (cmd === 'menueconomia') return reply(menus.menuEconomia);
        if (cmd === 'menudiversao') return reply(menus.menuDiversao);
        if (cmd === 'menuferramentas') return reply(menus.menuFerramentas);
        if (cmd === 'menudono') return isDonoOuHost ? reply(menus.menuDono) : reply('🔐 *Acesso Negado!*');

        if (cmd === 'ping') return reply('🏓 *Pong!* ' + Math.abs(Date.now() - (msg.messageTimestamp * 1000)) + 'ms');
        if (cmd === 'info') return reply(`ℹ️ *${configBot.nome}*\n👑 *Dono:* ${configBot.donoNome}\n⚙️ *Prefixo:* ${configBot.prefixo}`);
        if (cmd === 'status') return reply('🟢 *ONLINE* | Privacidade: ' + (configBot.privacidade ? 'ON' : 'OFF'));
        if (cmd === 'criador') return reply(`👑 *Criador:* ${configBot.donoNome} (+244 932 807 987)`);
        if (cmd === 'horas') return reply('🕒 *Luanda:* ' + new Date().toLocaleString('pt-AO', { timeZone: 'Africa/Luanda' }));
        if (cmd === 'perfil') return reply(`👤 *ID:* ${senderId}\n💰 *Saldo:* ${db.saldos[senderId] || 100} Kz`);

        // CONTROLE DE GRUPOS DO DONO (!listagrupos / !ativargp / !desativargp)
        if (cmd === 'listagrupos' && isDonoOuHost) {
            const lista = Object.values(await sock.groupFetchAllParticipating());
            if (!lista.length) return reply('📭 O bot não está em nenhum grupo.');
            let txt = `📡 *GRUPOS ONDE O BOT ESTÁ (${lista.length}):*\n\n`;
            lista.forEach((g, i) => {
                const st = db.gruposDesativados.includes(g.id) ? '🔴 DESATIVADO' : '🟢 ATIVO';
                txt += `*${i + 1}.* ${g.subject}\n   ↳ Status: *${st}*\n\n`;
            });
            txt += `💡 Use *${configBot.prefixo}ativargp N* ou *${configBot.prefixo}desativargp N*`;
            return reply(txt);
        }
        if ((cmd === 'ativargp' || cmd === 'desativargp') && isDonoOuHost) {
            const lista = Object.values(await sock.groupFetchAllParticipating());
            const idx = parseInt(partes.at(0)) - 1;
            const alvoGp = (!isNaN(idx) && lista[idx]) ? lista[idx] : (isGrupo ? lista.find(g => g.id === from) : null);
            if (!alvoGp) return reply(`⚠️ Ex: *${configBot.prefixo}${cmd} 1* (veja os números em *${configBot.prefixo}listagrupos*)`);
            if (cmd === 'desativargp') {
                if (!db.gruposDesativados.includes(alvoGp.id)) db.gruposDesativados.push(alvoGp.id);
                salvarDB();
                return reply(`🔴 *Bot DESATIVADO no grupo:* ${alvoGp.subject}`);
            } else {
                db.gruposDesativados = db.gruposDesativados.filter(x => x !== alvoGp.id);
                salvarDB();
                return reply(`🟢 *Bot ATIVADO no grupo:* ${alvoGp.subject}`);
            }
        }

        if ((cmd === 'silenciar' || cmd === 'dessilenciar') && isDonoOuHost && isGrupo) {
            const idAlvo = limparId(mentionedJid.at(0) || ctx?.participant || partes.at(0));
            if (!idAlvo) return reply(`⚠️ Ex: *${configBot.prefixo}silenciar @user*`);
            const ch = `${from}:${idAlvo}`;
            cmd === 'silenciar' ? (!db.silenciados.includes(ch) && db.silenciados.push(ch)) : (db.silenciados = db.silenciados.filter(x => x !== ch));
            salvarDB();
            return reply(cmd === 'silenciar' ? `🔇 @${idAlvo} silenciado!` : `🔊 @${idAlvo} dessilenciado!`);
        }
        if (cmd === 'bcgeral' && isDonoOuHost && argTexto) {
            const gps = Object.keys(await sock.groupFetchAllParticipating()).filter(g => !db.gruposDesativados.includes(g));
            for (const g of gps) { await sock.sendMessage(g, { text: '📡 *COMUNICADO GERAL DO DONO:*\n\n' + argTexto }); }
            return reply('✅ Enviado para ' + gps.length + ' grupos ativos!');
        }
        if (cmd === 'statusbot' && isDonoOuHost && argTexto) { await sock.updateProfileStatus(argTexto); return reply('📝 *Recado atualizado!*'); }

        if (cmd === "setprefixo" && isDonoOuHost && partes.at(0)) { configBot.prefixo = partes.at(0); return reply("Prefixo: " + configBot.prefixo); }
        if (cmd === "setnomebot" && isDonoOuHost && argTexto) { configBot.nome = argTexto; configBot.fotoMenu = null; return reply("Nome atualizado!"); }
        if (cmd === "setfotobot" && isDonoOuHost) { const imgMsg = m.imageMessage || ctx?.quotedMessage?.imageMessage; if (!imgMsg) return reply("Envie ou responda a uma foto."); configBot.fotoMenu = await streamParaBuffer(await downloadContentFromMessage(imgMsg, "image")); try { await sock.updateProfilePicture(sock.user.id, configBot.fotoMenu); } catch {} return reply("Foto atualizada!"); }
        if (cmd === "privacidade" && isDonoOuHost) { const op = (partes.at(0) || "").toLowerCase(); if (op === "on" || op === "off") { configBot.privacidade = (op === "on"); configBot.donosLids.add(senderId); return reply("Privacidade: " + op.toUpperCase()); } return reply("Usa: !privacidade on ou off"); }
        if ((cmd === "bloquear" || cmd === "desbloquear") && isDonoOuHost) { const idAlvo = limparId(mentionedJid.at(0) || ctx?.participant || partes.at(0)); if (!idAlvo) return reply("Marca o utilizador."); cmd === "bloquear" ? (!db.bloqueados.includes(idAlvo) && db.bloqueados.push(idAlvo)) : (db.bloqueados = db.bloqueados.filter(x => x !== idAlvo)); salvarDB(); return reply(cmd === "bloquear" ? "Bloqueado!" : "Desbloqueado!"); }
        if (cmd === "limpar" && isDonoOuHost) { limparPartidas(); return reply("Limpo!"); }
        if (await gerenciarSuperCmds(sock, msg, from, cmd, partes, argTexto, sender, mentionedJid, ctx, reply) !== null) return;
        if (gerenciarNovos(sock, msg, from, cmd, sender, mentionedJid, ctx, reply) !== null) return;
        if (await gerenciarDiversao(sock, msg, from, cmd, partes, argTexto, sender, mentionedJid, reply) !== null) return;
        if (gerenciarEconomia(sock, msg, from, cmd, partes, sender, mentionedJid, ctx, reply) !== null) return;
        if (await executarMidia(sock, msg, from, cmd, partes, argTexto, reply) !== null) return;
        await executarGrupo(sock, msg, from, cmd, partes, argTexto, sender, senderId, isDonoOuHost, botNum, botLid, ctx, mentionedJid, reply);
    } catch (e) { console.error(e); }
}
module.exports = { responderComando, getCfg };


