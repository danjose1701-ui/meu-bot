    sock.ev.on('group-participants.update', async ({ id, participants, action }) => {
        try {
            if (!id?.endsWith('@g.us')) return;
            const cfg = getCfg(id);
            if (action === 'add' && !cfg.bemvindo) return;
            if (action === 'remove' && !cfg.despedida) return;
            if (!['add', 'remove'].includes(action)) return;
            const meta = await sock.groupMetadata(id).catch(() => ({ subject: 'Grupo' }));
            for (const p of participants) {
                const jid = typeof p === 'string' ? p : (p.id || '');
                if (!jid) continue;
                const tag = `@${limparId(jid)}`;
                const padrao = action === 'add'
                    ? `╭━━〔 👋 *BEM-VINDO(A)* 〕━━╮\n┃ 👤 *Membro:* ${tag}\n┃ 🏠 *Grupo:* ${meta.subject}\n╰━━━━━━━━━━━━━━━━━━━━╯`
                    : `╭━━〔 🚪 *DESPEDIDA* 〕━━╮\n┃ 👤 *Membro:* ${tag}\n┃ 👋 Saiu do grupo.\n╰━━━━━━━━━━━━━━━━━━━━╯`;
                const txt = (action === 'add' ? (cfg.textoBemVindo || padrao) : (cfg.textoDespedida || padrao)).replace(/@user/gi, tag);
                let fotoUrl = null;
                try { fotoUrl = await sock.profilePictureUrl(jid, 'image'); } catch {}
                if (fotoUrl) {
                    await sock.sendMessage(id, { image: { url: fotoUrl }, caption: txt, mentions: [jid] });
                } else {
                    await sock.sendMessage(id, { text: txt, mentions: [jid] });
                }
            }
        } catch {}
    });
