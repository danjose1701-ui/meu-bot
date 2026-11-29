const fs = require('fs');
const path = require('path');

const dbPath = path.join(__dirname, 'dados.json');

let db = {
    prefixo: '!',
    nomeBot: 'BOT DO UTILIZADOR 🤖',
    privacidade: false,
    anticall: false,
    donosLids: ['244932807987', '244962308686'],
    bloqueados: [], gruposDesativados: [],
    silenciados: [],
    placar: {},
    saldos: {},
    diarios: {},
    casamentos: {},
    contagemMsgs: {},
    grupos: {}
};

if (fs.existsSync(dbPath)) {
    try {
        const lido = JSON.parse(fs.readFileSync(dbPath, 'utf8'));
        db = { ...db, ...lido };
    } catch {}
}

function salvarDB() {
    try {
        fs.writeFileSync(dbPath, JSON.stringify(db, null, 2));
    } catch (e) {
        console.error('Erro ao salvar dados.json:', e.message);
    }
}

module.exports = { db, salvarDB };

