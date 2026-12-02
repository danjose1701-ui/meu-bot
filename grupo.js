async function verificarModeracao(sock, msg, from, texto, sender, isDono) {
    try {
        if (!from?.endsWith('@g.us') || isDono) return false;
        const cfg = garantirCfg(from);
        const s = msg.key.participant || sender || '', alt = msg.key.participantAlt || '';
        const part = await getPart(sock, from, s, alt);
        if (part && (part.admin === 'admin' || part.admin === 'superadmin')) return false;

        const jidAlvo = part?.id || s || alt;
        const idAlvo = limparId(jidAlvo);
        const delKey = { remoteJid: from, fromMe: false, id: msg.key.id, participant: msg.key.participant || s };

        if (db.silenciados?.some(x => x.startsWith(`${from}_`) && (x.endsWith(`_${idAlvo}`) || x.endsWith(`_${limparId(s)}`) || x.endsWith(`_${limparId(alt)}`)))) {
            try { await sock.sendMessage(from, { delete: delKey }); } catch {}
            return true;
        }

        if (!cfg.antilink && !cfg.antipalavrao && !cfg.anti18 && !cfg.antisticker) return false;
        const m = msg.message?.ephemeralMessage?.message || msg.message || {};

        if (cfg.antisticker && (m.stickerMessage || msg.message?.stickerMessage)) {
            try { await sock.sendMessage(from, { delete: delKey }); } catch {}
            await sock.sendMessage(from, { text: `🚫 @${idAlvo}, é *proibido mandar sticker* neste grupo!`, mentions: [jidAlvo] });
            return true;
        }

        const txt = norm([texto, m.conversation, m.extendedTextMessage?.text, m.imageMessage?.caption, m.videoMessage?.caption].filter(Boolean).join(' '));
        const pals = txt.split(/\s+/).map(w => w.replace(/[^a-z0-9+-]/g, '')).filter(Boolean);

        if (cfg.antilink && links.some(l => txt.includes(l))) {
            try { await sock.sendMessage(from, { delete: delKey }); } catch {}
            await sock.groupParticipantsUpdate(from, [jidAlvo], 'remove').catch(() => {});
            await enviarCartao(sock, from, jidAlvo, `🚨 *MEMBRO REMOVIDO!* 🚨\n\n👤 *Usuário:* @${idAlvo}\n📌 *Motivo:* Envio de Link não autorizado (mensagem apagada)`, [jidAlvo]);
            return true;
        }
        if (cfg.antipalavrao && txt && palavroes.some(p => pals.includes(p))) {
            await advertirOuRemover(sock, msg, from, jidAlvo, alt, part, 'palavrao', 'Uso de palavrões');
            return true;
        }
        if (cfg.anti18 && (txt.includes('+18') || txt.includes('porno') || txt.includes('xvideos') || txt.includes('nudes') || msg.message?.viewOnceMessage || msg.message?.viewOnceMessageV2)) {
            await advertirOuRemover(sock, msg, from, jidAlvo, alt, part, 'adulto18', 'Conteúdo adulto (+18)');
            return true;
        }
        return false;
    } catch { return false; }
}
