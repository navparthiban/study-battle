import { describe, expect, it } from "vitest";
import {
  cleanQuestions,
  refersToMissingContent,
  shuffleChoices,
  type GeneratedQuestion,
} from "./questions";

const goodQuestion: GeneratedQuestion = {
  question: "What does the mitochondria produce?",
  choices: ["ATP", "DNA", "Glucose", "Oxygen"],
  correctIndex: 0,
  explanation: "The notes say mitochondria make ATP.",
  topic: "Cell biology",
};

describe("cleanQuestions", () => {
  it("keeps well-formed questions", () => {
    expect(cleanQuestions([goodQuestion])).toEqual([goodQuestion]);
  });

  it.each([
    ["three choices", { ...goodQuestion, choices: ["ATP", "DNA", "Glucose"] }],
    ["an out-of-range answer", { ...goodQuestion, correctIndex: 4 }],
    ["an empty question", { ...goodQuestion, question: "   " }],
    ["a missing explanation", { ...goodQuestion, explanation: undefined }],
    ["duplicate choices", { ...goodQuestion, choices: ["ATP", "atp.", "Glucose", "Oxygen"] }],
    ["something that isn't a question", "not an object"],
  ])("drops a question with %s", (_label, badQuestion) => {
    expect(cleanQuestions([badQuestion])).toEqual([]);
  });

  it("drops a question that repeats an earlier one", () => {
    const repeat = { ...goodQuestion, question: "what does the Mitochondria produce" };
    expect(cleanQuestions([goodQuestion, repeat])).toHaveLength(1);
  });

  it("keeps choices that differ only by a symbol, such as 2π and 2", () => {
    const circle = { ...goodQuestion, choices: ["2π", "2", "π", "4"], correctIndex: 0 };
    expect(cleanQuestions([circle])).toEqual([circle]);
  });

  it("keeps the good questions when some are bad", () => {
    const second = { ...goodQuestion, question: "Where is DNA stored?" };
    expect(cleanQuestions([goodQuestion, { nope: true }, second])).toHaveLength(2);
  });
});

describe("shuffleChoices", () => {
  it("keeps the correct answer pointing at the same choice text", () => {
    for (let seed = 0; seed < 20; seed++) {
      let state = seed;
      const random = () => ((state = (state * 9301 + 49297) % 233280) / 233280);
      const shuffled = shuffleChoices(goodQuestion, random);
      expect(shuffled.choices[shuffled.correctIndex]).toBe("ATP");
      expect([...shuffled.choices].sort()).toEqual([...goodQuestion.choices].sort());
    }
  });

  it("moves the correct answer away from always being first", () => {
    const positions = new Set(
      Array.from({ length: 50 }, () => shuffleChoices(goodQuestion).correctIndex),
    );
    expect(positions.size).toBeGreaterThan(1);
  });
});

describe("refersToMissingContent", () => {
  it.each([
    "What is the stoichiometric relationship between CCl4 and CF2Cl2 in the provided balanced equation?",
    "Using the provided data, what is the percent yield?",
    "According to the figure, which organelle makes ATP?",
    "What does the table show about solubility?",
    "In the diagram, where does the Calvin cycle occur?",
    "Why does the equation above need balancing?",
    "As shown below, what is the limiting reagent?",
    "What does the above reaction produce?",
    "Which reagent in the reaction below is in excess?",
    "What is the formula of the gas Freon mentioned in the past exam question?",
    "In the previous question, which reagent is in excess?",
    "Which compound from the example problem acts as a catalyst?",
    "Which gas, discussed in the lecture, is a refrigerant?",
    "On this worksheet, which gas is used as a propellant?",
    "Which Greek letter is used to write wavelength in the notes?",
    "According to the lecture, what is the enthalpy change?",
    "What is defined in the slides as entropy?",
    "From these notes, which reaction is exothermic?",
    "Which law is stated in your notes?",
  ])("catches %s", (text) => {
    expect(refersToMissingContent({ question: text })).toBe(true);
  });

  it.each([
    "Which compound is produced when 32.9 g of CCl4 reacts with excess HF: CCl4 + 2HF -> CF2Cl2 + 2HCl?",
    "What happens to the rate of photosynthesis above the optimal temperature?",
    "Which pressures fall below the vapor pressure of water?",
    "Which of the following best describes hydration?",
    "How do the notes define solvation?",
    "What is the flame test used to identify?",
    "Which gas is used in refrigerators?",
    "What is the Haber process used to make?",
    "Which practice reduces waste in a lab?",
    "What is the final product of the reaction?",
    "What is the problem with using CFCs as refrigerants?",
    "Which step is used in this class of reactions?",
    "Which notes are in a C major chord?",
    "What causes an error in the reading of a thermometer?",
    "Which slide rule setting multiplies two numbers?",
  ])("leaves %s alone", (text) => {
    expect(refersToMissingContent({ question: text })).toBe(false);
  });

  it("does not look at the choices, where 'all of the above' is fair", () => {
    expect(refersToMissingContent({ question: "Which are electrolytes?" })).toBe(false);
  });
});
