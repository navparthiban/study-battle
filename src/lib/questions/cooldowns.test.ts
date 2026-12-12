import { describe, expect, it } from "vitest";
import {
  availableProviders,
  cooldownFor,
  OVERLOADED_COOLDOWN_MS,
  planCooldownChanges,
  QUOTA_COOLDOWN_MS,
  STALLED_COOLDOWN_MS,
  type Cooldown,
  type CooldownReason,
} from "./cooldowns";
import type { ProviderAttempt, QuestionProvider } from "./generate";

const now = new Date("2026-10-14T12:00:00Z");

function failed(model: string, details: Partial<ProviderAttempt> = {}): ProviderAttempt {
  return { model, milliseconds: 1000, outcome: "failed", ...details };
}

function provider(name: string): QuestionProvider {
  return { name, generate: async () => ({ reply: {} }) };
}

function coolingFor(model: string, ms: number, reason: CooldownReason = "overloaded"): Cooldown {
  return { model, skipUntil: new Date(now.getTime() + ms), reason };
}

describe("cooldownFor", () => {
  it("skips an overloaded model (503) for 2 minutes", () => {
    expect(cooldownFor(failed("a", { status: 503 }))).toEqual({
      reason: "overloaded",
      durationMs: OVERLOADED_COOLDOWN_MS,
    });
  });

  it("treats a bad gateway (502) like an overloaded model", () => {
    expect(cooldownFor(failed("a", { status: 502 }))).toEqual({
      reason: "overloaded",
      durationMs: OVERLOADED_COOLDOWN_MS,
    });
  });

  it("skips a stalled model (timeout) for 5 minutes", () => {
    expect(cooldownFor(failed("a", { timedOut: true }))).toEqual({
      reason: "stalled",
      durationMs: STALLED_COOLDOWN_MS,
    });
  });

  it("uses Google's retry hint for a quota error (429)", () => {
    expect(cooldownFor(failed("a", { status: 429, retryAfterMs: 37_000 }))).toEqual({
      reason: "quota",
      durationMs: 37_000,
    });
  });

  it("skips a quota error (429) for 60 minutes when there is no hint", () => {
    expect(cooldownFor(failed("a", { status: 429 }))).toEqual({
      reason: "quota",
      durationMs: QUOTA_COOLDOWN_MS,
    });
  });

  it("does not skip a model for a bad reply or another error", () => {
    expect(cooldownFor({ model: "a", milliseconds: 1000, outcome: "bad format" })).toBeNull();
    expect(cooldownFor({ model: "a", milliseconds: 1000, outcome: "too few questions" })).toBeNull();
    expect(cooldownFor(failed("a", { status: 400 }))).toBeNull();
  });
});

describe("availableProviders", () => {
  const chain = [provider("a"), provider("b"), provider("c")];

  it("drops models cooling from a stall or a quota error", () => {
    const result = availableProviders(
      chain,
      [coolingFor("a", 60_000, "stalled"), coolingFor("b", 60_000, "quota")],
      now,
    );
    expect(result.providers.map((p) => p.name)).toEqual(["c"]);
    expect(result.skippedModels).toEqual(["a", "b"]);
    expect(result.lastResortModels).toEqual([]);
  });

  it("moves a model cooling from a 503 to the end as a last resort", () => {
    const result = availableProviders(chain, [coolingFor("a", 60_000, "overloaded")], now);
    expect(result.providers.map((p) => p.name)).toEqual(["b", "c", "a"]);
    expect(result.skippedModels).toEqual([]);
    expect(result.lastResortModels).toEqual(["a"]);
  });

  it("puts backup models after every main model, including last-resort ones", () => {
    const backupChain = [
      provider("a"),
      provider("b"),
      { ...provider("backup1"), isBackup: true },
      { ...provider("backup2"), isBackup: true },
    ];
    const result = availableProviders(
      backupChain,
      [coolingFor("a", 60_000, "overloaded"), coolingFor("backup1", 60_000, "overloaded")],
      now,
    );
    expect(result.providers.map((p) => p.name)).toEqual(["b", "a", "backup2", "backup1"]);
    expect(result.lastResortModels).toEqual(["a", "backup1"]);
  });

  it("keeps models whose cooldown has ended", () => {
    const result = availableProviders(chain, [coolingFor("a", -1, "quota")], now);
    expect(result.providers.map((p) => p.name)).toEqual(["a", "b", "c"]);
    expect(result.skippedModels).toEqual([]);
  });

  it("still drops stalled and quota models when every model is cooling", () => {
    const result = availableProviders(
      chain,
      [
        coolingFor("a", 60_000, "stalled"),
        coolingFor("b", 60_000, "overloaded"),
        coolingFor("c", 60_000, "quota"),
      ],
      now,
    );
    expect(result.providers.map((p) => p.name)).toEqual(["b"]);
    expect(result.skippedModels).toEqual(["a", "c"]);
    expect(result.lastResortModels).toEqual(["b"]);
  });

  it("leaves nothing to try when every model is cooling from a stall or quota error", () => {
    const result = availableProviders(
      chain,
      chain.map((p) => coolingFor(p.name, 60_000, "stalled")),
      now,
    );
    expect(result.providers).toEqual([]);
    expect(result.skippedModels).toEqual(["a", "b", "c"]);
  });
});

describe("planCooldownChanges", () => {
  it("starts a cooldown for a failed model and clears one for a model that worked", () => {
    const attempts: ProviderAttempt[] = [
      failed("a", { status: 503 }),
      { model: "b", milliseconds: 2000, outcome: "success" },
    ];
    expect(planCooldownChanges(attempts, [], now)).toEqual({
      upserts: [
        {
          model: "a",
          skipUntil: new Date(now.getTime() + OVERLOADED_COOLDOWN_MS),
          reason: "overloaded",
        },
      ],
      clears: ["b"],
    });
  });

  it("never shortens an existing cooldown", () => {
    const longQuota = coolingFor("a", QUOTA_COOLDOWN_MS);
    const result = planCooldownChanges([failed("a", { status: 503 })], [longQuota], now);
    expect(result.upserts).toEqual([]);
  });

  it("extends a cooldown that would end sooner", () => {
    const shortOne = coolingFor("a", 10_000);
    const result = planCooldownChanges([failed("a", { timedOut: true })], [shortOne], now);
    expect(result.upserts[0].skipUntil).toEqual(new Date(now.getTime() + STALLED_COOLDOWN_MS));
  });
});
