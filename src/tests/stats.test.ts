import { describe, expect, it } from "vitest";

import {
  buildEquityCurve,
  computeDrawdown,
  computeStats,
  computeStreaks,
  groupPerformance,
  performanceByMistake,
  pnlByDay,
  rDistribution,
  sortByCloseTime,
} from "@/lib/stats";
import { makeTrade, makeTradeSeries, makeTradeWithPnl } from "./fixtures";

describe("computeStats", () => {
  it("returns zeroed stats for an empty series", () => {
    const stats = computeStats([]);

    expect(stats.totalTrades).toBe(0);
    expect(stats.winRate).toBe(0);
    expect(stats.profitFactor).toBeNull();
    expect(stats.expectancy).toBeNull();
    expect(stats.expectancyR).toBeNull();
    expect(stats.avgHoldMs).toBeNull();
    expect(stats.maxDrawdown).toBe(0);
  });

  it("ignores trades that are not closed", () => {
    const stats = computeStats([
      makeTradeWithPnl(100),
      makeTradeWithPnl(100, 50, { closedAt: null }),
    ]);

    expect(stats.totalTrades).toBe(1);
    expect(stats.wins).toBe(1);
  });

  it("computes the win rate, average win and average loss", () => {
    const stats = computeStats(
      makeTradeSeries([100, -50, 200, -25, 75]),
    );

    expect(stats.totalTrades).toBe(5);
    expect(stats.wins).toBe(3);
    expect(stats.losses).toBe(2);
    expect(stats.winRate).toBeCloseTo(0.6, 4);
    expect(stats.avgWin).toBeCloseTo(125, 2);
    expect(stats.avgLoss).toBeCloseTo(-37.5, 2);
    expect(stats.totalNetPnl).toBe(300);
  });

  it("computes the profit factor", () => {
    const stats = computeStats(makeTradeSeries([100, -50]));

    // 100 gross profit / 50 gross loss
    expect(stats.profitFactor).toBeCloseTo(2, 4);
  });

  it("returns a null profit factor when there are no losses", () => {
    const stats = computeStats(makeTradeSeries([100, 50]));

    expect(stats.profitFactor).toBeNull();
    expect(stats.wins).toBe(2);
  });

  it("computes expectancy as winRate × avgWin + (1 − winRate) × avgLoss", () => {
    const stats = computeStats(makeTradeSeries([100, -50, 200, -25, 75]));

    // 0.6 × 125 + 0.4 × (−37.5) = 75 − 15 = 60
    expect(stats.expectancy).toBeCloseTo(60, 2);
  });

  it("computes expectancy in R", () => {
    const stats = computeStats(makeTradeSeries([100, -50, 200, -25, 75]));

    // R multiples: 2, -1, 4, -0.5, 1.5 → mean = 1.2
    expect(stats.expectancyR).toBeCloseTo(1.2, 4);
    expect(stats.totalR).toBeCloseTo(6, 4);
  });

  it("totals the fees and funding paid", () => {
    const stats = computeStats([
      makeTradeWithPnl(100, 50, { fees: 2.5, fundingFees: -0.5 }),
      makeTradeWithPnl(-20, 50, { fees: 1.5, fundingFees: 0 }),
    ]);

    // 2.5 + 1.5 in fees, minus 0.5 of funding paid.
    expect(stats.totalFees).toBe(3.5);
  });

  it("computes the average holding time", () => {
    const openedAt = new Date("2026-01-05T10:00:00Z");
    const stats = computeStats([
      makeTradeWithPnl(100, 50, {
        openedAt,
        closedAt: new Date("2026-01-05T12:00:00Z"),
      }),
    ]);

    expect(stats.avgHoldMs).toBe(2 * 60 * 60 * 1000);
  });

  it("finds the best and worst trades", () => {
    const stats = computeStats(makeTradeSeries([100, -50, 200, -25, 75]));

    expect(stats.bestTrade?.netPnl).toBe(200);
    expect(stats.worstTrade?.netPnl).toBe(-50);
    expect(stats.largestWin).toBe(200);
    expect(stats.largestLoss).toBe(-50);
  });

  it("counts breakeven trades separately", () => {
    const stats = computeStats(makeTradeSeries([100, 0, -50]));

    expect(stats.totalTrades).toBe(3);
    expect(stats.wins).toBe(1);
    expect(stats.losses).toBe(1);
    expect(stats.breakeven).toBe(1);
    expect(stats.winRate).toBeCloseTo(1 / 3, 4);
  });
});

describe("computeStreaks", () => {
  it("tracks the longest win and loss streaks", () => {
    const streaks = computeStreaks(
      makeTradeSeries([100, 100, 100, -50, -50, 100]),
    );

    expect(streaks.maxConsecutiveWins).toBe(3);
    expect(streaks.maxConsecutiveLosses).toBe(2);
    expect(streaks.currentStreak).toBe(1);
  });

  it("reports a negative current streak during a losing run", () => {
    const streaks = computeStreaks(makeTradeSeries([100, -50, -50]));

    expect(streaks.currentStreak).toBe(-2);
  });

  it("breaks the streak on a breakeven trade", () => {
    const streaks = computeStreaks(makeTradeSeries([100, 0, 100]));

    expect(streaks.maxConsecutiveWins).toBe(1);
    expect(streaks.currentStreak).toBe(1);
  });
});

describe("buildEquityCurve", () => {
  it("accumulates the net PnL from the starting balance", () => {
    const curve = buildEquityCurve(makeTradeSeries([100, -50, 200]), 1000);

    expect(curve).toHaveLength(3);
    expect(curve[0].equity).toBe(1100);
    expect(curve[1].equity).toBe(1050);
    expect(curve[2].equity).toBe(1250);
    expect(curve[2].cumulativePnl).toBe(250);
  });

  it("orders the curve by close time", () => {
    const curve = buildEquityCurve(
      [
        makeTradeWithPnl(300, 50, { id: 2, closedAt: new Date("2026-01-06T00:00:00Z") }),
        makeTradeWithPnl(100, 50, { id: 1, closedAt: new Date("2026-01-05T00:00:00Z") }),
      ],
      0,
    );

    expect(curve[0].tradeId).toBe(1);
    expect(curve[1].tradeId).toBe(2);
  });
});

describe("computeDrawdown", () => {
  it("measures the largest peak-to-trough drop", () => {
    const curve = buildEquityCurve(makeTradeSeries([100, -200, 50]), 0);

    // equity: 100 → -100 → -50. Peak 100, trough -100, drop 200.
    expect(curve[0].equity).toBe(100);
    expect(curve[1].equity).toBe(-100);
    const drawdown = computeDrawdown(curve, 0);

    expect(drawdown.maxDrawdown).toBe(200);
    expect(drawdown.peakEquity).toBe(100);
    expect(drawdown.troughEquity).toBe(-100);
  });

  it("counts a loss on the first trade as a drawdown from the starting balance", () => {
    const curve = buildEquityCurve(makeTradeSeries([-100]), 1000);
    const drawdown = computeDrawdown(curve, 1000);

    expect(drawdown.maxDrawdown).toBe(100);
    expect(drawdown.peakEquity).toBe(1000);
    expect(drawdown.troughEquity).toBe(900);
  });

  it("reports no drawdown for a monotonically rising curve", () => {
    const drawdown = computeDrawdown(
      buildEquityCurve(makeTradeSeries([100, 100, 100]), 0),
      0,
    );

    expect(drawdown.maxDrawdown).toBe(0);
  });

  it("handles an empty curve", () => {
    const drawdown = computeDrawdown([], 500);

    expect(drawdown.maxDrawdown).toBe(0);
    expect(drawdown.peakEquity).toBe(500);
  });
});

describe("groupPerformance", () => {
  it("groups by strategy and sorts by net PnL", () => {
    const groups = groupPerformance(
      [
        makeTradeWithPnl(100, 50, { strategyName: "Breakout" }),
        makeTradeWithPnl(-20, 50, { strategyName: "Breakout" }),
        makeTradeWithPnl(300, 50, { strategyName: "Trend pullback" }),
      ],
      (trade) => trade.strategyName,
    );

    expect(groups).toHaveLength(2);
    expect(groups[0].key).toBe("Trend pullback");
    expect(groups[0].netPnl).toBe(300);
    expect(groups[1].key).toBe("Breakout");
    expect(groups[1].count).toBe(2);
    expect(groups[1].wins).toBe(1);
    expect(groups[1].winRate).toBeCloseTo(0.5, 4);
  });

  it("skips trades without a key", () => {
    const groups = groupPerformance(
      [makeTradeWithPnl(100, 50, { strategyName: null })],
      (trade) => trade.strategyName,
    );

    expect(groups).toHaveLength(0);
  });

  it("groups by emotion", () => {
    const groups = groupPerformance(
      [
        makeTradeWithPnl(100, 50, { emotionBeforeTag: "CALM" }),
        makeTradeWithPnl(-100, 50, { emotionBeforeTag: "FOMO" }),
      ],
      (trade) => trade.emotionBeforeTag,
    );

    expect(groups.find((g) => g.key === "FOMO")?.netPnl).toBe(-100);
    expect(groups.find((g) => g.key === "FOMO")?.winRate).toBe(0);
  });
});

describe("performanceByMistake", () => {
  it("counts a trade under each of its mistakes", () => {
    const groups = performanceByMistake([
      makeTradeWithPnl(-100, 50, { mistakes: ["FOMO", "OVERSIZED"] }),
      makeTradeWithPnl(100, 50, { mistakes: ["FOMO"] }),
    ]);

    const fomo = groups.find((g) => g.key === "FOMO");
    const oversized = groups.find((g) => g.key === "OVERSIZED");

    expect(fomo?.count).toBe(2);
    expect(fomo?.netPnl).toBe(0);
    expect(oversized?.count).toBe(1);
    expect(oversized?.netPnl).toBe(-100);
  });

  it("ignores trades with no mistakes", () => {
    const groups = performanceByMistake([makeTradeWithPnl(100, 50, { mistakes: [] })]);

    expect(groups).toHaveLength(0);
  });

  it("ignores trades with no mistakes list at all", () => {
    const groups = performanceByMistake([
      makeTradeWithPnl(100, 50, { mistakes: undefined }),
    ]);

    expect(groups).toHaveLength(0);
  });
});

describe("rDistribution", () => {
  it("buckets trades by their R multiple", () => {
    const bins = rDistribution([
      makeTradeWithPnl(150, 50, { rMultiple: 3 }),
      makeTradeWithPnl(50, 50, { rMultiple: 1 }),
      makeTradeWithPnl(-25, 50, { rMultiple: -0.5 }),
      makeTradeWithPnl(-100, 50, { rMultiple: -2 }),
    ]);

    expect(bins).toHaveLength(7);
    // Bins are half-open, so exactly 3R falls into the last bucket.
    expect(bins.find((b) => b.label === "3R+")?.count).toBe(1);
    expect(bins.find((b) => b.label === "2R to 3R")?.count).toBe(0);
    expect(bins.find((b) => b.label === "1R to 2R")?.count).toBe(1);
    expect(bins.find((b) => b.label === "-1R to 0R")?.count).toBe(1);
    expect(bins.find((b) => b.label === "-2R to -1R")?.count).toBe(1);
  });

  it("covers the whole range without gaps or overlaps", () => {
    const bins = rDistribution([]);
    const total = bins.reduce((sum, bin) => sum + bin.count, 0);

    expect(total).toBe(0);
    for (let i = 1; i < bins.length; i += 1) {
      expect(bins[i].min).toBe(bins[i - 1].max);
    }
  });

  it("ignores trades without an R multiple", () => {
    const bins = rDistribution([makeTradeWithPnl(100, 50, { rMultiple: null })]);

    expect(bins.reduce((sum, bin) => sum + bin.count, 0)).toBe(0);
  });
});

describe("pnlByDay", () => {
  it("sums the PnL per calendar day", () => {
    const byDay = pnlByDay([
      makeTradeWithPnl(100, 50, { closedAt: new Date("2026-01-05T10:00:00Z") }),
      makeTradeWithPnl(-30, 50, { closedAt: new Date("2026-01-05T15:00:00Z") }),
      makeTradeWithPnl(50, 50, { closedAt: new Date("2026-01-06T10:00:00Z") }),
    ]);

    expect(byDay).toEqual([
      { date: "2026-01-05", pnl: 70 },
      { date: "2026-01-06", pnl: 50 },
    ]);
  });
});

describe("missing values", () => {
  it("treats a null net PnL as zero", () => {
    const stats = computeStats([
      makeTrade({ netPnl: null, rMultiple: null, fees: null, fundingFees: null }),
    ]);

    expect(stats.totalNetPnl).toBe(0);
    expect(stats.expectancyR).toBeNull();
    expect(stats.totalFees).toBe(0);
    expect(stats.wins).toBe(0);
    expect(stats.losses).toBe(0);
    expect(stats.breakeven).toBe(1);
  });

  it("keeps trades without a close date out of the equity curve", () => {
    const curve = buildEquityCurve(
      [
        makeTradeWithPnl(100, 50, { closedAt: null }),
        makeTradeWithPnl(50, 50, { closedAt: new Date("2026-01-05T10:00:00Z") }),
      ],
      0,
    );

    expect(curve).toHaveLength(1);
    expect(curve[0].netPnl).toBe(50);
  });

  it("ignores undated trades when grouping and bucketing by day", () => {
    const groups = groupPerformance(
      [makeTradeWithPnl(100, 50, { closedAt: null })],
      (trade) => trade.strategyName,
    );
    const byDay = pnlByDay([makeTradeWithPnl(100, 50, { closedAt: null })]);

    expect(groups).toHaveLength(0);
    expect(byDay).toHaveLength(0);
  });

  it("sorts trades without a close date last", () => {
    const ordered = sortByCloseTime([
      makeTradeWithPnl(100, 50, { id: 1, closedAt: null }),
      makeTradeWithPnl(50, 50, { id: 2, closedAt: new Date("2026-01-05T10:00:00Z") }),
    ]);

    expect(ordered[0].id).toBe(2);
    expect(ordered[1].id).toBe(1);
  });
});

describe("computeStats with a starting balance", () => {
  it("measures the drawdown against the starting balance", () => {
    const stats = computeStats(makeTradeSeries([-100, 50]), 1000);

    // equity: 900 → 950, the trough is 100 below the 1,000 starting balance.
    expect(stats.maxDrawdown).toBe(100);
    expect(stats.maxDrawdownPct).toBeCloseTo(10, 4);
  });
});

describe("computeDrawdown with a zero peak", () => {
  it("does not divide by zero", () => {
    const curve = buildEquityCurve(makeTradeSeries([-100]), 0);
    const drawdown = computeDrawdown(curve, 0);

    expect(drawdown.maxDrawdown).toBe(100);
    expect(drawdown.maxDrawdownPct).toBe(0);
  });
});

describe("rDistribution with custom bins", () => {
  it("uses the supplied bins", () => {
    const bins = rDistribution([makeTradeWithPnl(50, 50, { rMultiple: 1.5 })], [
      { label: "low", min: -Infinity, max: 1 },
      { label: "high", min: 1, max: Infinity },
    ]);

    expect(bins).toHaveLength(2);
    expect(bins[0].count).toBe(0);
    expect(bins[1].count).toBe(1);
  });
});
