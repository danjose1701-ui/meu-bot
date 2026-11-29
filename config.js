const fs = require('fs');
const path = require('path');
const { db, salvarDB } = require('./database');

const configBot = {
    get nome() { return db.nomeBot || 'BOT DO UTILIZADOR 🤖'; },
    set nome(v) { db.nomeBot = v; salvarDB(); },
    donoNome: 'Utilizador',
    get prefixo() { return db.prefixo || '!'; },
    set prefixo(v) { db.prefixo = v; salvarDB(); },
    get privacidade() { return Boolean(db.privacidade); },
    set privacidade(v) { db.privacidade = Boolean(v); salvarDB(); },
    donosLids: new Set(db.donosLids || ['244932807987', '244962308686']),
    fotoMenu: null
};

async function gerarImagemMenu() {
    if (configBot.fotoMenu) return configBot.fotoMenu;
    const pPng = path.join(__dirname, 'foto-bot.png');
    const pJpg = path.join(__dirname, 'foto-bot.jpg');
    if (fs.existsSync(pPng)) return fs.readFileSync(pPng);
    if (fs.existsSync(pJpg)) return fs.readFileSync(pJpg);
    return { url: 'https://placehold.co' };
}

module.exports = { configBot, gerarImagemMenu };
