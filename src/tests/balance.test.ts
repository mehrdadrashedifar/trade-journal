import { describe, expect, it } from "vitest";

import { computeRiskState, isSameDay, isSameWeek } from "@/lib/balance";
import type { RiskSettingsLike } from "@/lib/balance";

const SETTINGS: RiskSettingsLike = {
  startingBalance: 1000,
  currency: "USDT",
  timezone: "UTC",
  riskPerTradePct: 1,
  maxDailyLossPct: 3,
  maxWeeklyLossPct: 6,
  maxOpenRiskPct: 3,
  maxOpenTrades: 3,
  maxLeverage: 10,
  minRR: 1.5,
  maxConsecLosses: 3,
};

const NOW = new Date("2026-03-12T12:00:00.000Z");

function closed(id: number, netPnl: number, closedAt: Date) {
  return { id, netPnl, closedAt };
}

describe("computeRiskState", () => {
  it("derives the balance from the starting balance, closed PnL and cash flows", () => {
    const state = computeRiskState({
      settings: SETTINGS,
      closedTrades: [
        closed(1, 100, new Date("2026-03-10T12:00:00Z")),
        closed(2, -40, new Date("2026-03-11T12:00:00Z")),
      ],
      openTrades: [],
      cashFlows: [
        { type: "DEPOSIT", amount: 500 },
        { type: "WITHDRAWAL", amount: 200 },
      ],
      now: NOW,
    });

    expect(state.closedPnlTotal).toBe(60);
    expect(state.cashFlowTotal).toBe(300);
    expect(state.balance).toBe(1360);
  });

  it("counts only today's closed trades towards the daily result", () => {
    const state = computeRiskState({
      settings: SETTINGS,
      closedTrades: [
        closed(1, 100, new Date("2026-03-10T12:00:00Z")),
        closed(2, -40, new Date("2026-03-12T08:00:00Z")),
      ],
      openTrades: [],
      cashFlows: [],
      now: NOW,
    });

    expect(state.dailyPnl).toBe(-40);
    expect(state.weeklyPnl).toBe(60);
  });

  it("expresses the daily loss as a percentage of the balance", () => {
    const state = computeRiskState({
      settings: SETTINGS,
      closedTrades: [closed(1, -50, new Date("2026-03-12T08:00:00Z"))],
      openTrades: [],
      cashFlows: [],
      now: NOW,
    });

    // balance = 1000 - 50 = 950; loss 50 / 950 = 5.26%
    expect(state.dailyLossPct).toBeCloseTo(5.2632, 3);
    expect(state.dailyLimitReached).toBe(true);
    expect(state.canOpenTrade).toBe(false);
  });

  it("reports no daily loss when the day is in profit", () => {
    const state = computeRiskState({
      settings: SETTINGS,
      closedTrades: [closed(1, 50, new Date("2026-03-12T08:00:00Z"))],
      openTrades: [],
      cashFlows: [],
      now: NOW,
    });

    expect(state.dailyPnl).toBe(50);
    expect(state.dailyLossPct).toBe(0);
    expect(state.dailyLimitReached).toBe(false);
  });

  it("sums the risk of all open trades", () => {
    const state = computeRiskState({
      settings: SETTINGS,
      closedTrades: [],
      openTrades: [
        { id: 1, riskAmount: 10 },
        { id: 2, riskAmount: 15 },
      ],
      cashFlows: [],
      now: NOW,
    });

    expect(state.openRiskAmount).toBe(25);
    expect(state.openRiskPct).toBeCloseTo(2.5, 4);
    expect(state.openTradeCount).toBe(2);
  });

  it("counts consecutive losses from the most recent trade backwards", () => {
    const state = computeRiskState({
      settings: SETTINGS,
      closedTrades: [
        closed(1, -10, new Date("2026-03-10T08:00:00Z")),
        closed(2, -20, new Date("2026-03-11T08:00:00Z")),
        closed(3, 30, new Date("2026-03-12T08:00:00Z")),
      ],
      openTrades: [],
      cashFlows: [],
      now: NOW,
    });

    expect(state.consecutiveLosses).toBe(0);
    expect(state.streakLimitReached).toBe(false);
  });

  it("detects a losing streak that trips the limit", () => {
    const state = computeRiskState({
      settings: SETTINGS,
      closedTrades: [
        closed(1, 30, new Date("2026-03-08T08:00:00Z")),
        closed(2, -10, new Date("2026-03-09T08:00:00Z")),
        closed(3, -20, new Date("2026-03-10T08:00:00Z")),
        closed(4, -30, new Date("2026-03-11T08:00:00Z")),
      ],
      openTrades: [],
      cashFlows: [],
      now: NOW,
    });

    expect(state.consecutiveLosses).toBe(3);
    expect(state.streakLimitReached).toBe(true);
    expect(state.warnings.some((w) => w.code === "losing-streak")).toBe(true);
  });

  it("warns when the open risk exceeds the limit", () => {
    const state = computeRiskState({
      settings: SETTINGS,
      closedTrades: [],
      openTrades: [{ id: 1, riskAmount: 50 }],
      cashFlows: [],
      now: NOW,
    });

    expect(state.openRiskPct).toBeCloseTo(5, 4);
    expect(state.warnings.some((w) => w.code === "max-open-risk-exceeded")).toBe(true);
    expect(state.canOpenTrade).toBe(false);
  });

  it("warns when too many trades are open", () => {
    const state = computeRiskState({
      settings: SETTINGS,
      closedTrades: [],
      openTrades: [
        { id: 1, riskAmount: 1 },
        { id: 2, riskAmount: 1 },
        { id: 3, riskAmount: 1 },
      ],
      cashFlows: [],
      now: NOW,
    });

    expect(state.warnings.some((w) => w.code === "max-open-trades-exceeded")).toBe(true);
  });

  it("allows trading when every limit is respected", () => {
    const state = computeRiskState({
      settings: SETTINGS,
      closedTrades: [closed(1, 100, new Date("2026-03-12T08:00:00Z"))],
      openTrades: [{ id: 2, riskAmount: 10 }],
      cashFlows: [],
      now: NOW,
    });

    expect(state.canOpenTrade).toBe(true);
    expect(state.warnings).toHaveLength(0);
  });

  it("buckets days in the configured timezone, not the server's", () => {
    // 22:00 UTC is already the next day in Tehran (+03:30).
    const tehran: RiskSettingsLike = { ...SETTINGS, timezone: "Asia/Tehran" };

    const state = computeRiskState({
      settings: tehran,
      closedTrades: [closed(1, -100, new Date("2026-03-12T22:00:00Z"))],
      openTrades: [],
      cashFlows: [],
      now: new Date("2026-03-12T20:00:00Z"),
    });

    // In Tehran the close at 22:00 UTC lands on the 13th, so it is not "today".
    expect(state.dailyPnl).toBe(0);
  });
});

describe("isSameDay", () => {
  it("compares calendar days in the given timezone", () => {
    const a = new Date("2026-03-12T22:00:00Z");
    const b = new Date("2026-03-12T20:00:00Z");

    expect(isSameDay(a, b, "UTC")).toBe(true);
    expect(isSameDay(a, b, "Asia/Tehran")).toBe(false);
  });
});

describe("isSameWeek", () => {
  it("treats the ISO week as the unit", () => {
    const monday = new Date("2026-03-09T00:00:00Z");
    const sunday = new Date("2026-03-15T23:00:00Z");
    const nextMonday = new Date("2026-03-16T00:00:00Z");

    expect(isSameWeek(monday, sunday, "UTC")).toBe(true);
    expect(isSameWeek(sunday, nextMonday, "UTC")).toBe(false);
  });
});

describe("defensive defaults", () => {
  it("falls back to UTC when no timezone is configured", () => {
    const state = computeRiskState({
      settings: { ...SETTINGS, timezone: "" },
      closedTrades: [closed(1, 10, new Date("2026-03-12T08:00:00Z"))],
      openTrades: [],
      cashFlows: [],
      now: NOW,
    });

    expect(state.timezone).toBe("UTC");
    expect(state.dailyPnl).toBe(10);
  });

  it("treats a null net PnL as zero", () => {
    const state = computeRiskState({
      settings: SETTINGS,
      closedTrades: [
        { id: 1, netPnl: null, closedAt: new Date("2026-03-12T08:00:00Z") },
      ],
      openTrades: [],
      cashFlows: [],
      now: NOW,
    });

    expect(state.closedPnlTotal).toBe(0);
    expect(state.dailyPnl).toBe(0);
    expect(state.balance).toBe(1000);
  });

  it("handles a zero balance without dividing by zero", () => {
    const state = computeRiskState({
      settings: { ...SETTINGS, startingBalance: 0 },
      closedTrades: [],
      openTrades: [{ id: 1, riskAmount: 10 }],
      cashFlows: [],
      now: NOW,
    });

    expect(state.balance).toBe(0);
    expect(state.openRiskPct).toBe(0);
    expect(state.dailyLossPct).toBe(0);
  });

  it("ignores closed trades that have no close date", () => {
    const state = computeRiskState({
      settings: SETTINGS,
      closedTrades: [{ id: 1, netPnl: 50, closedAt: null }],
      openTrades: [],
      cashFlows: [],
      now: NOW,
    });

    expect(state.closedPnlTotal).toBe(50);
    expect(state.dailyPnl).toBe(0);
    expect(state.consecutiveLosses).toBe(0);
  });
});
