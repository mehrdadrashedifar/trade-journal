import { describe, expect, it } from "vitest";

import {
  CASH_FLOW_TYPES,
  CHECK_IN_PHASES,
  DIRECTIONS,
  EMOTIONS,
  EMOTION_EMOJI,
  EMOTION_LABELS,
  EXIT_REASONS,
  MISTAKES,
  MISTAKE_EMOJI,
  MISTAKE_LABELS,
  SITUATIONS,
  TIMEFRAMES,
  TRADE_STATUSES,
  URGES,
  isOneOf,
  parseStrategyRules,
} from "@/lib/constants";

describe("constants", () => {
  it("covers every emotion, situation, urge and mistake with a label", () => {
    for (const emotion of EMOTIONS) {
      expect(EMOTION_LABELS[emotion]).toBeTruthy();
      expect(EMOTION_EMOJI[emotion]).toBeTruthy();
    }
    for (const code of MISTAKES) {
      expect(MISTAKE_LABELS[code]).toBeTruthy();
      expect(MISTAKE_EMOJI[code]).toBeTruthy();
    }
  });

  it("keeps the spec §7.2 vocabularies intact", () => {
    expect(EMOTIONS).toHaveLength(12);
    expect(SITUATIONS).toHaveLength(11);
    expect(URGES).toHaveLength(6);
    expect(MISTAKES).toHaveLength(11);
    expect(TIMEFRAMES).toEqual(["1m", "5m", "15m", "30m", "1h", "4h", "1D", "1W"]);
  });

  it("has no duplicate values inside a vocabulary", () => {
    const vocabularies = [
      DIRECTIONS,
      TRADE_STATUSES,
      EXIT_REASONS,
      CASH_FLOW_TYPES,
      CHECK_IN_PHASES,
      EMOTIONS,
      SITUATIONS,
      URGES,
      MISTAKES,
    ];
    for (const vocabulary of vocabularies) {
      expect(new Set(vocabulary).size).toBe(vocabulary.length);
    }
  });
});

describe("isOneOf", () => {
  it("accepts known values and rejects unknown ones", () => {
    expect(isOneOf("LONG", DIRECTIONS)).toBe(true);
    expect(isOneOf("long", DIRECTIONS)).toBe(false);
    expect(isOneOf("SIDEWAYS", SITUATIONS)).toBe(true);
    expect(isOneOf("NOPE", SITUATIONS)).toBe(false);
  });
});

describe("parseStrategyRules", () => {
  it("splits one rule per line and trims them", () => {
    expect(parseStrategyRules("  first  \n\n second\n   \nthird")).toEqual([
      "first",
      "second",
      "third",
    ]);
  });

  it("returns an empty list for missing rules", () => {
    expect(parseStrategyRules(null)).toEqual([]);
    expect(parseStrategyRules(undefined)).toEqual([]);
    expect(parseStrategyRules("")).toEqual([]);
  });
});
