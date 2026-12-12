import type { GeneratedQuestion } from "./questions";

const GREEK_LETTERS: Record<string, string> = {
  pi: "π",
  theta: "θ",
  lambda: "λ",
};

// Lowercase only: "Pi" is also inorganic phosphate in biology ("ADP + Pi").
const GREEK_WORD = new RegExp(`\\b(${Object.keys(GREEK_LETTERS).join("|")})\\b`, "g");

const SUPERSCRIPTS: Record<string, string> = { "2": "²", "3": "³" };

/**
 * A safety net for the symbols the AI is asked to write itself. It only changes
 * words that are almost never anything but a symbol: "pi r^2" becomes "π r²" and
 * "delta H <= 0" becomes "ΔH ≤ 0". Words that are only sometimes a symbol, such as
 * a river delta, an alpha male or a beta version, are left alone, and only whole
 * words change, so "pipe" stays "pipe".
 */
export function withMathSymbols(text: string) {
  return (
    text
      // "delta H" is one symbol: ΔH. Only a single capital letter joins, never "delta Hydrogen".
      .replace(/\b[Dd]elta (?=[A-Z]\b)/g, "Δ")
      .replace(GREEK_WORD, (word) => GREEK_LETTERS[word])
      .replace(/\bsqrt\b/g, "√")
      .replace(/<=/g, "≤")
      .replace(/>=/g, "≥")
      .replace(/!=/g, "≠")
      // Only ^2 and ^3 have a superscript, and only right after a letter, digit or bracket.
      .replace(/(?<=[A-Za-z0-9)])\^([23])(?![0-9])/g, (_match, power: string) => SUPERSCRIPTS[power])
  );
}

// Every Greek letter name. Delta is the capital Δ, as in "delta H".
const ALL_GREEK_LETTERS: Record<string, string> = {
  alpha: "α",
  beta: "β",
  gamma: "γ",
  delta: "Δ",
  epsilon: "ε",
  theta: "θ",
  lambda: "λ",
  mu: "μ",
  pi: "π",
  rho: "ρ",
  sigma: "σ",
  tau: "τ",
  phi: "φ",
  omega: "ω",
};

const ANY_GREEK_WORD = new RegExp(`\\b(${Object.keys(ALL_GREEK_LETTERS).join("|")})\\b`, "gi");

/** Like withMathSymbols, but every Greek letter name becomes its symbol, in any case. */
function withEveryGreekLetter(text: string) {
  return withMathSymbols(text).replace(
    ANY_GREEK_WORD,
    (word) => ALL_GREEK_LETTERS[word.toLowerCase()],
  );
}

/**
 * A question with math symbols in every piece of text the player reads. The answer position is unchanged.
 * In a question about the letters or symbols themselves every Greek name is a symbol, so all of them
 * change; otherwise four choices like "mu", "delta", "lambda" and "pi" would come out in two styles.
 */
export function questionWithMathSymbols<T extends GeneratedQuestion>(question: T): T {
  const convert = /\b(greek letters?|symbols?)\b/i.test(question.question)
    ? withEveryGreekLetter
    : withMathSymbols;
  return {
    ...question,
    question: convert(question.question),
    choices: question.choices.map(convert),
    explanation: convert(question.explanation),
  };
}
