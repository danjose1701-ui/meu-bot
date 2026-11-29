const partidas = new Map();
const quizzes = [
    { pergunta: "Qual é a capital de Angola?", resposta: "luanda" },
    { pergunta: "Quanto é 5 x 5?", resposta: "25" },
    { pergunta: "Qual é o planeta vermelho?", resposta: "marte" },
    { pergunta: "Quantos dias tem uma semana?", resposta: "7" }
];
const matematicas = [
    { pergunta: "Quanto é 12 + 8?", resposta: "20" },
    { pergunta: "Quanto é 9 x 7?", resposta: "63" },
    { pergunta: "Quanto é 100 / 4?", resposta: "25" },
    { pergunta: "Quanto é 50 - 17?", resposta: "33" }
];
const piadas = ["O que o zero disse para o oito? Que cinto bonito!", "O que o pato falou para a pata? Vem quá!"];
const frases = ["O sucesso é a soma de pequenos esforços repetidos dia após dia.", "Acredite no teu potencial."];
const verdades = ["Qual foi a maior mentira que já contaste?", "Qual é o teu maior medo?"];
const desafios = ["Envia um áudio a cantar!", "Manda 'Eu amo este grupo' em letras maiúsculas!"];

function jogar(comando, chave, args, text) {
    if (comando === "adivinha") {
        partidas.set(chave, String(Math.floor(Math.random() * 10) + 1));
        return "🎮 *ADIVINHA!* Pensei num número de 1 a 10. Usa *!resposta + número*.";
    }
    if (comando === "quiz") {
        const q = quizzes[Math.floor(Math.random() * quizzes.length)];
        partidas.set(chave, q.resposta);
        return `🧠 *QUIZ:* ${q.pergunta}\nUsa *!resposta tua_resposta*`;
    }
    if (comando === "matematica") {
        const m = matematicas[Math.floor(Math.random() * matematicas.length)];
        partidas.set(chave, m.resposta);
        return `🔢 *MATEMÁTICA:* ${m.pergunta}\nUsa *!resposta* para responder.`;
    }
    if (comando === "resposta") {
        if (!text) return "⚠️ Escreve a resposta após !resposta.";
        const resp = partidas.get(chave);
        if (!resp) return "❌ Não tens partida ativa.";
        if (text.trim().toLowerCase() === resp.toLowerCase()) { partidas.delete(chave); return "🏆 *Correto!*"; }
        return "❌ Incorreto! Tenta de novo.";
    }
    if (comando === "ppt") {
        const op = ["pedra", "papel", "tesoura"];
        const jog = (args || "").toLowerCase();
        if (!op.includes(jog)) return "⚠️ Usa: !ppt pedra, papel ou tesoura.";
        const bot = op[Math.floor(Math.random() * 3)];
        if (jog === bot) return `🤝 Empate! Bot: *${bot}*`;
        const g = (jog === "pedra" && bot === "tesoura") || (jog === "papel" && bot === "pedra") || (jog === "tesoura" && bot === "papel");
        return g ? `🏆 Ganhaste! Bot: *${bot}*` : `😅 Perdeste! Bot: *${bot}*`;
    }
    if (comando === "sorte") return `🍀 A tua sorte hoje é *${Math.floor(Math.random() * 101)}%*!`;
    if (comando === "piada") return `😂 ${piadas[Math.floor(Math.random() * piadas.length)]}`;
    if (comando === "frase") return `✨ ${frases[Math.floor(Math.random() * frases.length)]}`;
    if (comando === "verdade") return `🤫 *VERDADE:* ${verdades[Math.floor(Math.random() * verdades.length)]}`;
    if (comando === "desafio") return `🔥 *DESAFIO:* ${desafios[Math.floor(Math.random() * desafios.length)]}`;
    return null;
}

module.exports = { jogar };
