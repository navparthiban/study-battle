import { describe, expect, it } from "vitest";
import type { GeneratedQuestion } from "./questions";
import { questionWithMathSymbols, withMathSymbols } from "./mathSymbols";

describe("withMathSymbols", () => {
  it.each([
    ["pi r^2", "π r²"],
    ["delta H <= 0", "ΔH ≤ 0"],
    ["sqrt(2)", "√(2)"],
    ["theta = 30 degrees", "θ = 30 degrees"],
    ["a wavelength lambda of 500 nm", "a wavelength λ of 500 nm"],
  ])("turns %j into %j", (input, expected) => {
    expect(withMathSymbols(input)).toBe(expected);
  });

  it("swaps comparison symbols", () => {
    expect(withMathSymbols("x >= 3 and y != 4")).toBe("x ≥ 3 and y ≠ 4");
  });

  it("joins delta with a following capital letter, as in delta G", () => {
    expect(withMathSymbols("Which sign has delta G for a spontaneous reaction?")).toBe(
      "Which sign has ΔG for a spontaneous reaction?",
    );
  });

  it("makes ^2 and ^3 into superscripts after a letter, digit or bracket", () => {
    expect(withMathSymbols("r^2, 10^3 and (a+b)^2")).toBe("r², 10³ and (a+b)²");
  });

  it("leaves other powers and a stray caret alone", () => {
    expect(withMathSymbols("x^4, x^23 and ^2")).toBe("x^4, x^23 and ^2");
  });

  // Words that are only sometimes a symbol are left for the AI to write as symbols.
  it.each([
    "Which river delta floods most often?",
    "the delta in temperature",
    "delta Hydrogen",
    "an alpha male and a beta version of the software",
    "ADP + Pi gives ATP",
    "Pi is about 3.14",
    "the Greek letters sigma and omega",
  ])("leaves %j unchanged", (text) => {
    expect(withMathSymbols(text)).toBe(text);
  });

  it.each([
    "A pipe in the spinal column",
    "The alphabet and the alphanumeric code",
    "all of the above",
    "a sigmoid curve and the gammarus shrimp",
    "mutation, music and the muon",
    "pizza pie and a thetan",
  ])("never changes letters inside other words: %j", (text) => {
    expect(withMathSymbols(text)).toBe(text);
  });

  it("does not change text with no math words", () => {
    expect(withMathSymbols("What does the mitochondria produce?")).toBe(
      "What does the mitochondria produce?",
    );
  });
});

describe("questionWithMathSymbols", () => {
  const question: GeneratedQuestion = {
    question: "What is the area of a circle with radius r?",
    choices: ["pi r^2", "2 pi r", "pi r", "r^2"],
    correctIndex: 0,
    explanation: "The area is pi times r^2.",
    topic: "Circles",
  };

  it("converts the question, every choice and the explanation", () => {
    const converted = questionWithMathSymbols(question);
    expect(converted.choices).toEqual(["π r²", "2 π r", "π r", "r²"]);
    expect(converted.explanation).toBe("The area is π times r².");
  });

  it("shows every choice as a symbol when the question is about the letters themselves", () => {
    const aboutLetters: GeneratedQuestion = {
      question: "Which Greek letter is used to write wavelength?",
      choices: ["mu", "delta", "lambda", "pi"],
      correctIndex: 2,
      explanation: "Wavelength is written with lambda.",
      topic: "Waves",
    };
    const converted = questionWithMathSymbols(aboutLetters);
    expect(converted.choices).toEqual(["μ", "Δ", "λ", "π"]);
    expect(converted.explanation).toBe("Wavelength is written with λ.");
    expect(converted.correctIndex).toBe(2);

    const aboutSymbols = { ...aboutLetters, question: "Which symbol stands for wavelength?" };
    expect(questionWithMathSymbols(aboutSymbols).choices).toEqual(["μ", "Δ", "λ", "π"]);
  });

  it("converts every Greek letter name, in any case, in a question about the letters", () => {
    const names: GeneratedQuestion = {
      question: "Which of these is a Greek letter?",
      choices: ["Alpha", "Epsilon", "rho", "OMEGA"],
      correctIndex: 0,
      explanation: "Tau, phi and sigma are Greek letters too.",
      topic: "Greek",
    };
    const converted = questionWithMathSymbols(names);
    expect(converted.choices).toEqual(["α", "ε", "ρ", "ω"]);
    expect(converted.explanation).toBe("τ, φ and σ are Greek letters too.");
  });

  it("leaves a question that only mentions a chemical symbol alone", () => {
    const sodium: GeneratedQuestion = {
      question: "What is the chemical symbol for sodium?",
      choices: ["Na", "K", "S", "So"],
      correctIndex: 0,
      explanation: "Sodium's symbol is Na.",
      topic: "Elements",
    };
    expect(questionWithMathSymbols(sodium)).toEqual(sodium);
  });

  it("still keeps river deltas and alpha males as words in an ordinary question", () => {
    const ordinary: GeneratedQuestion = {
      question: "Which river delta floods most often?",
      choices: ["The Nile delta", "An alpha male", "A beta version", "A sigma bond"],
      correctIndex: 0,
      explanation: "It is a delta.",
      topic: "Geography",
    };
    expect(questionWithMathSymbols(ordinary).choices).toEqual([
      "The Nile delta",
      "An alpha male",
      "A beta version",
      "A sigma bond",
    ]);
  });

  it("keeps the same correct answer position and the other fields", () => {
    const converted = questionWithMathSymbols(question);
    expect(converted.correctIndex).toBe(0);
    expect(converted.topic).toBe("Circles");
  });
});
