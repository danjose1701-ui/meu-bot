const { configBot } = require('./config');
const { db, salvarDB } = require('./database');

const limpar = (j) => (j || '').split('@').at(0).split(':').at(0).replace(/\D/g, '');

function gerenciarEconomia(sock, msg, from, cmd, partes, sender, mentionedJid, ctx, reply) {
    const p = configBot.prefixo;
    const id = limpar(sender);
    if (!db.saldos[id]) db.saldos[id] = 100;

    if (cmd === 'saldo' || cmd === 'carteira') {
        const conjuge = db.casamentos?.[id] ? `\n💍 *Casado(a) com:* @${db.casamentos[id]}` : '';
        return sock.sendMessage(from, {
            text: `💳 *CARTEIRA DE @${id}*\n\n💰 *Saldo:* ${db.saldos[id]} Kz\n🏆 *Pontos:* ${db.placar[sender] || 0} pts${conjuge}`,
            mentions: db.casamentos?.[id] ? [sender, db.casamentos[id] + '@s.whatsapp.net'] : [sender]
        }, { quoted: msg });
    }

    if (cmd === 'diario' || cmd === 'daily') {
        const agora = Date.now();
        const ultimo = db.diarios[id] || 0;
        const espera = 24 * 60 * 60 * 1000;
        if (agora - ultimo < espera) {
            const horas = Math.ceil((espera - (agora - ultimo)) / (1000 * 60 * 60));
            return reply(`⏳ Você já resgatou seu prêmio diário! Volte em *${horas}h*.`);
        }
        db.saldos[id] += 500;
        db.diarios[id] = agora;
        salvarDB();
        return reply(`🎁 *RECOMPENSA DIÁRIA!*\nVocê recebeu *+500 Kz*!\n💰 *Novo saldo:* ${db.saldos[id]} Kz`);
    }

    if (cmd === 'pix' || cmd === 'transferir') {
        const alvo = mentionedJid.at(0) || ctx?.participant;
        const idAlvo = limpar(alvo);
        const valor = parseInt(partes.find(x => /^\d+$/.test(x)));
        if (!idAlvo || !valor || valor <= 0) return reply(`⚠️ Ex: *${p}pix @user 200*`);
        if (idAlvo === id) return reply('😅 Não pode transferir para si mesmo.');
        if (db.saldos[id] < valor) return reply(`❌ Saldo insuficiente! Você tem *${db.saldos[id]} Kz*.`);

        if (!db.saldos[idAlvo]) db.saldos[idAlvo] = 100;
        db.saldos[id] -= valor;
        db.saldos[idAlvo] += valor;
        salvarDB();
        return sock.sendMessage(from, {
            text: `💸 *TRANSFERÊNCIA REALIZADA!*\nDe: @${id}\nPara: @${idAlvo}\nValor: *${valor} Kz*`,
            mentions: [sender, alvo]
        }, { quoted: msg });
    }

    if (cmd === 'apostar') {
        const valor = parseInt(partes.at(0));
        if (!valor || valor <= 0) return reply(`⚠️ Ex: *${p}apostar 100*`);
        if (db.saldos[id] < valor) return reply(`❌ Saldo insuficiente! Você tem *${db.saldos[id]} Kz*.`);

        if (Math.random() < 0.48) {
            db.saldos[id] += valor;
            salvarDB();
            return reply(`🎰 *VOCÊ GANHOU!* +${valor} Kz!\n💰 *Saldo atual:* ${db.saldos[id]} Kz`);
        } else {
            db.saldos[id] -= valor;
            salvarDB();
            return reply(`📉 *VOCÊ PERDEU!* -${valor} Kz!\n💰 *Saldo atual:* ${db.saldos[id]} Kz`);
        }
    }

    return null;
}

module.exports = { gerenciarEconomia };
