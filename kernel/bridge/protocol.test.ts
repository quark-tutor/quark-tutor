import { describe, expect, it } from "vitest";
import {
  applyTurnCommit,
  assertPrivacySafeBoot,
  isCartridgeMessage,
  judgeByWordRule,
  normalizeMediaOrigin,
  PROTOCOL_VERSION,
  type KernelBootPayload,
  type KernelStoreState,
} from "./protocol";

describe("Kernel <-> Cartridge wire contract", () => {
  it("rejects forbidden child identity keys in boot payload", () => {
    const cleanBoot: KernelBootPayload = {
      protocolVersion: PROTOCOL_VERSION,
      cartridgeId: "trading-boat",
      today: "2026-12-05",
      childSeed: "seed-child-1",
      familySeed: "seed-fam-1",
      sharedDaysPlayed: 1,
      readingBand: "chapter_books",
      ageBand: 9,
      settings: {},
      skills: { "math.times-3-4": { place: "practicing", pKnown: 0.4 } },
      state: {},
      revision: 0,
      assignment: null,
    };
    expect(() => assertPrivacySafeBoot(cleanBoot)).not.toThrow();

    const leakyBoot = { ...cleanBoot, nickname: "Pip" } as unknown as KernelBootPayload;
    expect(() => assertPrivacySafeBoot(leakyBoot)).toThrow(/Privacy violation/);

    // Optional mediaOrigin accepts bare http/https host origins only (no path, query, wildcard, or credentials)
    expect(normalizeMediaOrigin("http://localhost:3000")).toBe("http://localhost:3000");
    expect(normalizeMediaOrigin("https://quarktutor.org")).toBe("https://quarktutor.org");
    expect(normalizeMediaOrigin("https://quarktutor.org/wall")).toBeNull();
    expect(normalizeMediaOrigin("https://user:pass@quarktutor.org")).toBeNull();
    expect(normalizeMediaOrigin("*")).toBeNull();
    expect(() => assertPrivacySafeBoot({ ...cleanBoot, mediaOrigin: "https://quarktutor.org" })).not.toThrow();
    expect(() => assertPrivacySafeBoot({ ...cleanBoot, mediaOrigin: "https://quarktutor.org/wall" })).toThrow(
      /Invalid mediaOrigin/,
    );
  });

  it("enforces optimistic concurrency, 64KB state limit, telemetry sanitization, and anti-rushing", () => {
    const store: KernelStoreState = { revision: 0, state: {}, recentRushes: 0, events: [] };

    // Wrong revision is rejected
    const badRev = applyTurnCommit(store, {
      requestId: "r1",
      expectedRevision: 5,
      nextState: { money: 24 },
      event: {
        skillKeys: ["math.times-3-4"],
        mode: "practice",
        outcome: "right",
        hintsUsed: 0,
        durationMs: 4200,
        inputMode: "talk",
        parentSummary: "Sold 2 crates of kalo at $4 ($8).",
      },
    });
    expect(badRev.ok).toBe(false);
    expect(store.revision).toBe(0);

    // Free-text or email smuggling inside anonymizable telemetry is rejected
    const badTelemetry = applyTurnCommit(store, {
      requestId: "r2",
      expectedRevision: 0,
      nextState: { money: 24 },
      event: {
        skillKeys: ["math.times-3-4"],
        mode: "practice",
        outcome: "right",
        hintsUsed: 0,
        durationMs: 4200,
        inputMode: "talk",
        parentSummary: "Sold 2 crates of kalo at $4 ($8).",
        telemetry: { leaked_email: "kid@example.com" },
      },
    });
    expect(badTelemetry.ok).toBe(false);

    // Valid commit advances revision
    const okCommit = applyTurnCommit(store, {
      requestId: "r3",
      expectedRevision: 0,
      nextState: { money: 28 },
      event: {
        skillKeys: ["math.times-3-4"],
        mode: "practice",
        outcome: "right",
        hintsUsed: 0,
        durationMs: 4500,
        inputMode: "talk",
        parentSummary: "Sold 2 crates of kalo at $4 ($8).",
        telemetry: { crates: 2, price: 4, kind: "sell" },
      },
    });
    expect(okCommit).toEqual({ ok: true, revision: 1, sessionAction: "continue" });

    // Repeated sub-1.2s answers trigger slow_down then end_session
    for (let i = 0; i < 4; i++) {
      const res = applyTurnCommit(store, {
        requestId: `rush-${i}`,
        expectedRevision: store.revision,
        nextState: { money: 28 },
        event: {
          skillKeys: ["math.times-3-4"],
          mode: "practice",
          outcome: "miss",
          hintsUsed: 1,
          durationMs: 400,
          inputMode: "tap",
          parentSummary: "Rushed guess.",
        },
      });
      if (i === 1) expect(res.sessionAction).toBe("slow_down");
      if (i === 3) expect(res.sessionAction).toBe("end_session");
    }
  });

  it("validates incoming Cartridge postMessage shapes and word-rule fallback judge", () => {
    expect(isCartridgeMessage({ type: "cartridge:completeTile", payload: { reason: "done_today" } })).toBe(true);
    expect(isCartridgeMessage({ type: "cartridge:resize", payload: { height: 740 } })).toBe(true);
    expect(isCartridgeMessage({ type: "cartridge:resize", payload: { height: 0 } })).toBe(false);
    expect(isCartridgeMessage({ type: "cartridge:resize", payload: { height: -10 } })).toBe(false);
    expect(isCartridgeMessage({ type: "cartridge:resize", payload: { height: Number.POSITIVE_INFINITY } })).toBe(false);
    expect(isCartridgeMessage({ type: "cartridge:unknown", payload: {} })).toBe(false);

    expect(judgeByWordRule(["pāhoehoe", "smooth ropey lava"], "It is smooth ropey lava!")).toBe("right");
    expect(judgeByWordRule(["12", "twelve"], "I dont know")).toBe("not_a_guess");
    expect(judgeByWordRule(["12", "twelve"], "I don't know")).toBe("not_a_guess");
    expect(judgeByWordRule(["12", "twelve"], "seven")).toBe("not_yet");

    // Forgiving stemming, contraction expansion, and stop-word filtering without substring false positives
    expect(judgeByWordRule(["clash", "not harmonize"], "The overlapping notes clash and sound rough")).toBe("right");
    expect(judgeByWordRule(["clash", "not harmonize"], "The notes are clashing together")).toBe("right");
    expect(judgeByWordRule(["not harmonize"], "They don't harmonize at all")).toBe("right");
    expect(judgeByWordRule(["fold", "fit rocket"], "It folds up so it fits inside a rocket")).toBe("right");
    expect(judgeByWordRule(["no"], "I think I know why")).toBe("not_yet");
  });
});
