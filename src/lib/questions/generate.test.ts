import { describe, expect, it } from "vitest";
import {
  AllProvidersFailedError,
  buildQuestionPrompt,
  DIFFICULTY_DESCRIPTIONS,
  generateQuestions,
  MAX_NOTES_CHARACTERS,
  minimumUsableQuestions,
  NotesTooShortError,
  prepareNotes,
  ProviderError,
  type QuestionProvider,
} from "./generate";

function makeQuestions(count: number) {
  return Array.from({ length: count }, (_, i) => ({
    question: `Question number ${i + 1}?`,
    choices: [`Right ${i}`, `Wrong A ${i}`, `Wrong B ${i}`, `Wrong C ${i}`],
    correctIndex: 0,
    explanation: "Because the notes say so.",
    topic: "Topic",
  }));
}

/** A fake provider whose model replies with whatever `reply` returns. */
function provider(name: string, reply: () => Promise<unknown>): QuestionProvider {
  return { name, generate: async () => ({ reply: await reply() }) };
}

const notes = "Mitochondria produce ATP. ".repeat(20);

describe("generateQuestions", () => {
  it("uses the first provider when it works", async () => {
    const result = await generateQuestions(notes, [
      provider("first", async () => ({ questions: makeQuestions(10) })),
      provider("second", async () => {
        throw new Error("should not be called");
      }),
    ]);
    expect(result.providerName).toBe("first");
    expect(result.questions).toHaveLength(10);
  });

  it("falls through providers that error or return junk", async () => {
    const result = await generateQuestions(notes, [
      provider("overloaded", async () => {
        throw new Error("503 high demand");
      }),
      provider("junk", async () => ({ text: "Sure! Here are some questions..." })),
      provider("too few", async () => ({ questions: makeQuestions(2) })),
      provider("working", async () => ({ questions: makeQuestions(8) })),
    ]);
    expect(result.providerName).toBe("working");
    expect(result.questions).toHaveLength(8);
    expect(result.attempts.map((a) => [a.model, a.outcome])).toEqual([
      ["overloaded", "failed"],
      ["junk", "bad format"],
      ["too few", "too few questions"],
      ["working", "success"],
    ]);
    expect(result.attempts[0].detail).toBe("503 high demand");
  });

  it("returns at most 10 questions", async () => {
    const result = await generateQuestions(notes, [
      provider("chatty", async () => ({ questions: makeQuestions(15) })),
    ]);
    expect(result.questions).toHaveLength(10);
  });

  it("keeps each correct answer attached to its question after shuffling", async () => {
    const result = await generateQuestions(notes, [
      provider("first", async () => ({ questions: makeQuestions(10) })),
    ]);
    result.questions.forEach((question, i) => {
      expect(question.choices[question.correctIndex]).toBe(`Right ${i}`);
    });
  });

  it("explains the problem when every provider fails", async () => {
    await expect(
      generateQuestions(notes, [
        provider("down", async () => {
          throw new Error("network");
        }),
      ]),
    ).rejects.toThrow(AllProvidersFailedError);
  });

  it("records why each model failed, even when every model fails", async () => {
    const failure = generateQuestions(notes, [
      provider("busy", async () => {
        throw new ProviderError("busy returned HTTP 503", { status: 503 });
      }),
      provider("stalled", async () => {
        throw new ProviderError("stalled timed out", { timedOut: true });
      }),
    ]);
    const error = await failure.catch((e: unknown) => e);
    expect(error).toBeInstanceOf(AllProvidersFailedError);
    const attempts = (error as AllProvidersFailedError).attempts;
    expect(attempts.map((a) => [a.model, a.status, a.timedOut])).toEqual([
      ["busy", 503, undefined],
      ["stalled", undefined, true],
    ]);
  });

  it("records which model a router picked", async () => {
    const result = await generateQuestions(notes, [
      {
        name: "openrouter/free",
        generate: async () => ({
          reply: { questions: makeQuestions(10) },
          servedBy: "upstage/solar-pro-3:free",
        }),
      },
    ]);
    expect(result.attempts[0].servedBy).toBe("upstage/solar-pro-3:free");
  });
});

describe("generateQuestions batches", () => {
  it("asks for the requested number and returns at most that many", async () => {
    let sentPrompt = "";
    const result = await generateQuestions(
      notes,
      [
        {
          name: "first",
          generate: async (prompt: string) => {
            sentPrompt = prompt;
            return { reply: { questions: makeQuestions(8) } };
          },
        },
      ],
      { count: 5 },
    );
    expect(sentPrompt).toContain("Write 5 questions");
    expect(result.questions).toHaveLength(5);
  });

  it("treats a reply as failed when it has under 60% of the requested questions", async () => {
    const result = await generateQuestions(
      notes,
      [
        provider("two of five", async () => ({ questions: makeQuestions(2) })),
        provider("three of five", async () => ({ questions: makeQuestions(3) })),
      ],
      { count: 5 },
    );
    expect(minimumUsableQuestions(5)).toBe(3);
    expect(minimumUsableQuestions(10)).toBe(6);
    expect(result.providerName).toBe("three of five");
  });

  it("lists existing questions in the prompt and drops new ones that repeat them", async () => {
    const existing = makeQuestions(2);
    let sentPrompt = "";
    const repeatOfFirst = { ...existing[0], question: "question NUMBER 1" };
    const fresh = makeQuestions(6).slice(2);

    const result = await generateQuestions(
      notes,
      [
        {
          name: "background",
          generate: async (prompt: string) => {
            sentPrompt = prompt;
            return { reply: { questions: [repeatOfFirst, ...fresh] } };
          },
        },
      ],
      { count: 5, avoid: existing },
    );

    expect(sentPrompt).toContain("Do not repeat them");
    expect(sentPrompt).toContain("- Question number 1?");
    expect(sentPrompt).toContain("- Question number 2?");
    expect(result.questions.map((q) => q.question)).toEqual(fresh.map((q) => q.question));
  });

  it("leaves the avoid list out of the prompt when there is nothing to avoid", async () => {
    let sentPrompt = "";
    await generateQuestions(notes, [
      {
        name: "first",
        generate: async (prompt: string) => {
          sentPrompt = prompt;
          return { reply: { questions: makeQuestions(10) } };
        },
      },
    ]);
    expect(sentPrompt).not.toContain("Do not repeat them");
  });
});

describe("generateQuestions difficulty", () => {
  it("labels every question with the difficulty that was asked for", async () => {
    const result = await generateQuestions(
      notes,
      [provider("first", async () => ({ questions: makeQuestions(5) }))],
      { count: 5, difficulty: "hard" },
    );
    expect(result.questions.map((q) => q.difficulty)).toEqual(Array(5).fill("hard"));
  });

  it("ignores any difficulty the model writes itself", async () => {
    const selfLabeled = makeQuestions(5).map((q) => ({ ...q, difficulty: "easy" }));
    const result = await generateQuestions(
      notes,
      [provider("first", async () => ({ questions: selfLabeled }))],
      { count: 5, difficulty: "medium" },
    );
    expect(result.questions.every((q) => q.difficulty === "medium")).toBe(true);
  });

  it("asks for easy questions by default", async () => {
    let sentPrompt = "";
    const result = await generateQuestions(notes, [
      {
        name: "first",
        generate: async (prompt: string) => {
          sentPrompt = prompt;
          return { reply: { questions: makeQuestions(10) } };
        },
      },
    ]);
    expect(sentPrompt).toContain("EASY difficulty");
    expect(result.questions[0].difficulty).toBe("easy");
  });

  it("tells medium and hard calculations to use numbers that are not in a worked example", () => {
    for (const level of ["medium", "hard"] as const) {
      expect(buildQuestionPrompt(notes, 5, [], level)).toContain(
        "use different numbers from any worked example",
      );
    }
  });

  it("tells the model what each level means", () => {
    for (const level of ["easy", "medium", "hard"] as const) {
      const prompt = buildQuestionPrompt(notes, 5, [], level);
      expect(prompt).toContain(`${level.toUpperCase()} difficulty`);
      expect(prompt).toContain(DIFFICULTY_DESCRIPTIONS[level]);
    }
  });
});

describe("questions that point at material the player cannot see", () => {
  it("tells the model every question must stand on its own", () => {
    const prompt = buildQuestionPrompt(notes, 5);
    expect(prompt).toContain("Every question must stand on its own");
    expect(prompt).toContain("write them into the question itself");
  });

  it("names past exam questions and the lecture as things the player cannot see", () => {
    const prompt = buildQuestionPrompt(notes, 5);
    expect(prompt).toContain("a past exam question");
    expect(prompt).toContain("the lecture");
  });

  it("tells the model at every level to test the idea behind exam and practice problems, not the problem itself", () => {
    for (const level of ["easy", "medium", "hard"] as const) {
      const prompt = buildQuestionPrompt(notes, 5, [], level);
      expect(prompt).toContain("test the idea behind them");
      expect(prompt).toContain("Never ask about the problem itself");
    }
  });

  it("asks easy questions to recall something a student of the subject should know", () => {
    expect(DIFFICULTY_DESCRIPTIONS.easy).toContain("should know");
    expect(DIFFICULTY_DESCRIPTIONS.easy).toContain("matters only because of where it appears");
  });

  it("drops a question that mentions the provided equation and keeps the rest", async () => {
    const batch = makeQuestions(6);
    batch[2] = { ...batch[2], question: "What does the provided balanced equation show?" };
    const result = await generateQuestions(
      notes,
      [provider("first", async () => ({ questions: batch }))],
      { count: 5 },
    );
    expect(result.questions).toHaveLength(5);
    expect(result.questions.map((q) => q.question)).not.toContain(batch[2].question);
  });

  it("still returns the right questions when some are dropped after an avoid list", async () => {
    const existing = makeQuestions(2);
    const fresh = makeQuestions(8).slice(2);
    fresh[0] = { ...fresh[0], question: "Which value appears in the table above?" };
    const result = await generateQuestions(
      notes,
      [provider("background", async () => ({ questions: fresh }))],
      { count: 5, avoid: existing },
    );
    expect(result.questions.map((q) => q.question)).toEqual(
      fresh.slice(1, 6).map((q) => q.question),
    );
  });

  it("treats a reply as too short when too many questions were dropped", async () => {
    const batch = makeQuestions(5).map((q, i) =>
      i < 3 ? { ...q, question: `Using the provided figure, what is ${i}?` } : q,
    );
    const result = await generateQuestions(
      notes,
      [
        provider("mostly bad", async () => ({ questions: batch })),
        provider("good", async () => ({ questions: makeQuestions(5) })),
      ],
      { count: 5 },
    );
    expect(result.providerName).toBe("good");
  });
});

describe("math symbols", () => {
  it("tells the model at every level to write symbols, but keep words that are not symbols", () => {
    for (const level of ["easy", "medium", "hard"] as const) {
      const prompt = buildQuestionPrompt(notes, 5, [], level);
      expect(prompt).toContain("write the symbol, not its name");
      expect(prompt).toContain("π, Δ, θ, λ, α, β, γ, σ, μ, ω, ≤, ≥, ≠, √, ², ³");
      expect(prompt).toContain("river delta");
    }
  });

  it("asks for every choice to be a symbol when the question is about the letters themselves", () => {
    expect(buildQuestionPrompt(notes, 5)).toContain(
      "In a question about the letters or symbols themselves, write every choice as the symbol.",
    );
  });

  it("turns symbol words the model still wrote out into symbols, keeping the right answer right", async () => {
    const batch = makeQuestions(5);
    batch[0] = {
      question: "What is the area of a circle with radius r?",
      choices: ["pi r^2", "2 pi r", "pi r", "r^2"],
      correctIndex: 0,
      explanation: "The area is pi times r^2.",
      topic: "Circles",
    };
    const result = await generateQuestions(
      notes,
      [provider("first", async () => ({ questions: batch }))],
      { count: 5 },
    );
    const circle = result.questions.find((q) => q.topic === "Circles")!;
    expect(circle.choices[circle.correctIndex]).toBe("π r²");
    expect([...circle.choices].sort()).toEqual(["2 π r", "r²", "π r", "π r²"].sort());
    expect(circle.explanation).toBe("The area is π times r².");
  });

  it("does not drop two choices that differ only by a symbol", async () => {
    const batch = makeQuestions(5);
    batch[0] = { ...batch[0], choices: ["2π", "2", "π", "4"] };
    const result = await generateQuestions(
      notes,
      [provider("first", async () => ({ questions: batch }))],
      { count: 5 },
    );
    expect(result.questions).toHaveLength(5);
  });
});

describe("prepareNotes", () => {
  it("rejects notes that are too short", () => {
    expect(() => prepareNotes("ATP.")).toThrow(NotesTooShortError);
  });

  it("cuts very long notes down to the limit", () => {
    const result = prepareNotes("word ".repeat(MAX_NOTES_CHARACTERS));
    expect(result.notes.length).toBe(MAX_NOTES_CHARACTERS);
    expect(result.wasTruncated).toBe(true);
  });

  it("tidies extra spaces and blank lines", () => {
    const result = prepareNotes(`${notes}\n\n\n\n   More   notes.`);
    expect(result.notes.endsWith("ATP.\n\nMore notes.")).toBe(true);
    expect(result.wasTruncated).toBe(false);
  });
});
