import { describe, expect, it } from "vitest";
import { ProviderError } from "./generate";
import {
  buildOpenRouterRequest,
  OPENROUTER_MODELS,
  parseOpenRouterReply,
  parseRetryDelayMs,
  rateLimitResetMs,
} from "./providers";

describe("parseRetryDelayMs", () => {
  it('reads "37s" from a Gemini 429 reply', () => {
    const body = {
      error: {
        code: 429,
        details: [
          { "@type": "type.googleapis.com/google.rpc.QuotaFailure" },
          { "@type": "type.googleapis.com/google.rpc.RetryInfo", retryDelay: "37s" },
        ],
      },
    };
    expect(parseRetryDelayMs(body)).toBe(37_000);
  });

  it("returns undefined when there is no hint", () => {
    expect(parseRetryDelayMs({ error: { code: 429 } })).toBeUndefined();
    expect(parseRetryDelayMs(undefined)).toBeUndefined();
  });
});

describe("OpenRouter", () => {
  const model = OPENROUTER_MODELS[0];

  it("asks a listed model for schema-following JSON with thinking off", () => {
    const request = buildOpenRouterRequest(model, "Write 5 questions");
    expect(request.model).toBe(model);
    expect(request.messages).toEqual([{ role: "user", content: "Write 5 questions" }]);
    expect(request.response_format.type).toBe("json_schema");
    expect(request.response_format.json_schema.schema.required).toEqual(["questions"]);
    expect(request.reasoning).toEqual({ effort: "none" });
    expect(request.provider).toEqual({ require_parameters: true });
  });

  it("only lists free models", () => {
    expect(OPENROUTER_MODELS.length).toBeGreaterThan(0);
    for (const listed of OPENROUTER_MODELS) expect(listed).toMatch(/:free$/);
  });

  it("reads the questions from a reply", () => {
    const parsed = parseOpenRouterReply(model, {
      model,
      choices: [{ message: { content: '{"questions":[]}' } }],
    });
    expect(parsed).toEqual({ reply: { questions: [] }, servedBy: undefined });
  });

  it("notes when OpenRouter answered with a different model", () => {
    const parsed = parseOpenRouterReply(model, {
      model: "some/other-model:free",
      choices: [{ message: { content: '{"questions":[]}' } }],
    });
    expect(parsed.servedBy).toBe("some/other-model:free");
  });

  it("treats an error inside a successful reply as a failure with its status", () => {
    let thrown: unknown;
    try {
      parseOpenRouterReply(model, { error: { code: 503, message: "upstream overloaded" } });
    } catch (error) {
      thrown = error;
    }
    expect(thrown).toBeInstanceOf(ProviderError);
    expect((thrown as ProviderError).message).toMatch(/upstream overloaded/);
    expect((thrown as ProviderError).details.status).toBe(503);
  });

  it("reads how long until the rate limit resets", () => {
    const now = 1_000_000;
    expect(rateLimitResetMs(String(now + 42_000), now)).toBe(42_000);
    expect(rateLimitResetMs(null, now)).toBeUndefined();
    expect(rateLimitResetMs(String(now - 1), now)).toBeUndefined();
  });
});
