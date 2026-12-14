import { describe, expect, it } from "vitest";

import {
  calculateBreakEven,
  calculateLiquidationPrice,
  calculatePosition,
  calculateResult,
  hasBlockingWarning,
  roundTo,
} from "@/lib/calc";

describe("calculatePosition", () => {
  // --- The worked example from spec §8.3 -------------------------------
  it("sizes a long so that the loss at the stop equals the risk amount", () => {
    const result = calculatePosition({
      balance: 5000,
      riskPct: 1,
      direction: "LONG",
      entry: 65000,
      stopLoss: 64000,
      leverage: 5,
      feePct: 0.055,
    });

    const lossAtStop = result.quantity * 1000 + result.estFees;
    expect(lossAtStop).toBeCloseTo(50, 1);
    expect(result.riskAmount).toBe(50);
  });

  it("matches the spec's expected quantity, position value and margin", () => {
    const result = calculatePosition({
      balance: 5000,
      riskPct: 1,
      direction: "LONG",
      entry: 65000,
      stopLoss: 64000,
      leverage: 5,
      feePct: 0.055,
    });

    expect(result.quantity).toBeCloseTo(0.04669, 5);
    expect(result.positionValue).toBeCloseTo(3035, 0);
    expect(result.margin).toBeCloseTo(607, 0);
    expect(result.marginPctOfBalance).toBeCloseTo(12.14, 1);
  });

  it("warns when the stop loss is on the wrong side", () => {
    const result = calculatePosition({
      balance: 1000,
      riskPct: 1,
      direction: "LONG",
      entry: 100,
      stopLoss: 105,
      leverage: 2,
      feePct: 0.05,
    });

    expect(result.warnings.length).toBeGreaterThan(0);
    expect(result.warnings.some((w) => w.code === "stop-loss-wrong-side")).toBe(true);
    expect(result.isValid).toBe(false);
  });

  it("warns when the stop loss is on the wrong side of a short", () => {
    const result = calculatePosition({
      balance: 1000,
      riskPct: 1,
      direction: "SHORT",
      entry: 100,
      stopLoss: 95,
      leverage: 2,
      feePct: 0.05,
    });

    expect(result.warnings.some((w) => w.code === "stop-loss-wrong-side")).toBe(true);
    expect(result.isValid).toBe(false);
  });

  // --- Risk sizing --------------------------------------------------------
  it("prefers an explicit risk amount over the risk percentage", () => {
    const result = calculatePosition({
      balance: 10000,
      riskPct: 1,
      riskAmount: 25,
      direction: "LONG",
      entry: 100,
      stopLoss: 90,
      leverage: 1,
      feePct: 0,
    });

    expect(result.riskAmount).toBe(25);
    expect(result.riskPct).toBeCloseTo(0.25, 4);
  });

  it("honours a zero risk percentage", () => {
    const result = calculatePosition({
      balance: 10000,
      riskPct: 0,
      direction: "LONG",
      entry: 100,
      stopLoss: 90,
      leverage: 1,
      feePct: 0,
    });

    expect(result.riskAmount).toBe(0);
    expect(result.quantity).toBe(0);
  });

  it("sizes a short so that the loss at the stop equals the risk amount", () => {
    const result = calculatePosition({
      balance: 5000,
      riskPct: 1,
      direction: "SHORT",
      entry: 65000,
      stopLoss: 66000,
      leverage: 5,
      feePct: 0.055,
    });

    const lossAtStop = result.quantity * 1000 + result.estFees;
    expect(lossAtStop).toBeCloseTo(50, 1);
  });

  it("charges more fees than a fee-free calculation would", () => {
    const withFees = calculatePosition({
      balance: 5000,
      riskPct: 1,
      direction: "LONG",
      entry: 65000,
      stopLoss: 64000,
      leverage: 1,
      feePct: 0.055,
    });
    const withoutFees = calculatePosition({
      balance: 5000,
      riskPct: 1,
      direction: "LONG",
      entry: 65000,
      stopLoss: 64000,
      leverage: 1,
      feePct: 0,
    });

    expect(withFees.quantity).toBeLessThan(withoutFees.quantity);
    expect(withFees.estFees).toBeGreaterThan(0);
    expect(withoutFees.estFees).toBe(0);
  });

  // --- Guards -------------------------------------------------------------
  it("rejects a zero stop distance instead of dividing by zero", () => {
    const result = calculatePosition({
      balance: 1000,
      riskPct: 1,
      direction: "LONG",
      entry: 100,
      stopLoss: 100,
      leverage: 1,
    });

    expect(result.warnings.some((w) => w.code === "zero-stop-distance")).toBe(true);
    expect(result.quantity).toBe(0);
    expect(Number.isFinite(result.quantity)).toBe(true);
  });

  it("rejects a non-positive balance, entry and stop loss", () => {
    const result = calculatePosition({
      balance: 0,
      riskPct: 1,
      direction: "LONG",
      entry: 0,
      stopLoss: -5,
      leverage: 1,
    });

    const codes = result.warnings.map((w) => w.code);
    expect(codes).toContain("invalid-balance");
    expect(codes).toContain("invalid-entry");
    expect(codes).toContain("invalid-stop-loss");
    expect(result.isValid).toBe(false);
  });

  it("rejects leverage below 1x", () => {
    const result = calculatePosition({
      balance: 1000,
      riskPct: 1,
      direction: "LONG",
      entry: 100,
      stopLoss: 90,
      leverage: 0.5,
    });

    expect(result.warnings.some((w) => w.code === "invalid-leverage")).toBe(true);
  });

  // --- Prices -------------------------------------------------------------
  it("computes the liquidation price for an isolated long", () => {
    const result = calculatePosition({
      balance: 5000,
      riskPct: 1,
      direction: "LONG",
      entry: 100000,
      stopLoss: 95000,
      leverage: 10,
      feePct: 0.055,
      maintenanceMarginPct: 0.5,
    });

    // entry * (1 - 1/lev + mmr) = 100000 * (1 - 0.1 + 0.005)
    expect(result.liquidationPrice).toBeCloseTo(90500, 2);
  });

  it("computes the liquidation price for an isolated short", () => {
    const result = calculatePosition({
      balance: 5000,
      riskPct: 1,
      direction: "SHORT",
      entry: 100000,
      stopLoss: 105000,
      leverage: 10,
      feePct: 0.055,
      maintenanceMarginPct: 0.5,
    });

    // entry * (1 + 1/lev - mmr) = 100000 * (1 + 0.1 - 0.005)
    expect(result.liquidationPrice).toBeCloseTo(109500, 2);
  });

  it("returns no liquidation price for spot or 1x", () => {
    const spot = calculatePosition({
      balance: 5000,
      riskPct: 1,
      direction: "LONG",
      entry: 100,
      stopLoss: 90,
      leverage: 5,
      marketType: "SPOT",
    });
    const oneX = calculatePosition({
      balance: 5000,
      riskPct: 1,
      direction: "LONG",
      entry: 100,
      stopLoss: 90,
      leverage: 1,
    });

    expect(spot.liquidationPrice).toBeNull();
    expect(oneX.liquidationPrice).toBeNull();
  });

  it("forces 1x leverage for spot", () => {
    const result = calculatePosition({
      balance: 5000,
      riskPct: 1,
      direction: "LONG",
      entry: 100,
      stopLoss: 90,
      leverage: 20,
      marketType: "SPOT",
    });

    expect(result.margin).toBeCloseTo(result.positionValue, 6);
  });

  it("flags liquidation happening before the stop loss", () => {
    // 20x long: liquidation sits at 100000 * (1 - 0.05 + 0.005) = 95,500.
    // A stop at 90,000 is *below* it, so price reaches the liquidation price
    // first and the position is liquidated before the stop can trigger.
    const result = calculatePosition({
      balance: 5000,
      riskPct: 1,
      direction: "LONG",
      entry: 100000,
      stopLoss: 90000,
      leverage: 20,
      feePct: 0.055,
      maintenanceMarginPct: 0.5,
    });

    expect(result.liquidationPrice).toBeCloseTo(95500, 2);
    expect(result.warnings.some((w) => w.code === "liquidation-before-stop")).toBe(true);
    expect(result.isValid).toBe(false);
  });

  it("does not flag liquidation when the stop is hit first", () => {
    // The stop at 99,000 is above the liquidation price, so the stop triggers
    // before the position can be liquidated.
    const result = calculatePosition({
      balance: 5000,
      riskPct: 1,
      direction: "LONG",
      entry: 100000,
      stopLoss: 99000,
      leverage: 20,
      feePct: 0.055,
      maintenanceMarginPct: 0.5,
    });

    expect(result.warnings.some((w) => w.code === "liquidation-before-stop")).toBe(false);
    expect(result.isValid).toBe(true);
  });

  it("computes the break-even price for both directions", () => {
    const long = calculatePosition({
      balance: 5000,
      riskPct: 1,
      direction: "LONG",
      entry: 100,
      stopLoss: 90,
      feePct: 0.05,
    });
    const short = calculatePosition({
      balance: 5000,
      riskPct: 1,
      direction: "SHORT",
      entry: 100,
      stopLoss: 110,
      feePct: 0.05,
    });

    expect(long.breakEven).toBeCloseTo(100.1, 6);
    expect(short.breakEven).toBeCloseTo(99.9, 6);
  });

  // --- Targets ------------------------------------------------------------
  it("computes R and profit for each take profit", () => {
    const result = calculatePosition({
      balance: 5000,
      riskPct: 1,
      direction: "LONG",
      entry: 65000,
      stopLoss: 64000,
      takeProfits: [68000],
      leverage: 5,
      feePct: 0.055,
    });

    expect(result.targets).toHaveLength(1);
    expect(result.targets[0].rr).toBeCloseTo(3, 4);
    expect(result.targets[0].profit).toBeGreaterThan(0);
    expect(result.targets[0].fees).toBeGreaterThan(0);
  });

  it("flags a take profit on the wrong side of the entry", () => {
    const result = calculatePosition({
      balance: 5000,
      riskPct: 1,
      direction: "LONG",
      entry: 65000,
      stopLoss: 64000,
      takeProfits: [63000],
      leverage: 5,
    });

    expect(result.warnings.some((w) => w.code === "take-profit-wrong-side")).toBe(true);
  });

  it("flags a take profit above the entry of a short", () => {
    const result = calculatePosition({
      balance: 5000,
      riskPct: 1,
      direction: "SHORT",
      entry: 65000,
      stopLoss: 66000,
      takeProfits: [67000],
      leverage: 5,
    });

    expect(result.warnings.some((w) => w.code === "take-profit-wrong-side")).toBe(true);
  });

  it("ignores non-positive take profits", () => {
    const result = calculatePosition({
      balance: 5000,
      riskPct: 1,
      direction: "LONG",
      entry: 65000,
      stopLoss: 64000,
      takeProfits: [0, -100, 68000],
      leverage: 5,
    });

    expect(result.targets).toHaveLength(1);
    expect(result.warnings.some((w) => w.code === "invalid-take-profit")).toBe(true);
  });

  // --- Policy warnings ----------------------------------------------------
  it("warns when leverage exceeds the maximum", () => {
    const result = calculatePosition({
      balance: 5000,
      riskPct: 1,
      direction: "LONG",
      entry: 65000,
      stopLoss: 64000,
      leverage: 20,
      maxLeverage: 10,
    });

    expect(result.warnings.some((w) => w.code === "leverage-too-high")).toBe(true);
  });

  it("warns when the best target is below the minimum R:R", () => {
    const result = calculatePosition({
      balance: 5000,
      riskPct: 1,
      direction: "LONG",
      entry: 65000,
      stopLoss: 64000,
      takeProfits: [65500],
      leverage: 5,
      minRR: 1.5,
    });

    expect(result.warnings.some((w) => w.code === "rr-below-minimum")).toBe(true);
  });

  it("does not warn about R:R when the best target meets the minimum", () => {
    const result = calculatePosition({
      balance: 5000,
      riskPct: 1,
      direction: "LONG",
      entry: 65000,
      stopLoss: 64000,
      takeProfits: [68000],
      leverage: 5,
      minRR: 1.5,
    });

    expect(result.warnings.some((w) => w.code === "rr-below-minimum")).toBe(false);
  });

  it("blocks when the open risk limit would be exceeded", () => {
    const result = calculatePosition({
      balance: 5000,
      riskPct: 1,
      direction: "LONG",
      entry: 65000,
      stopLoss: 64000,
      leverage: 5,
      openRiskPct: 2.5,
      maxOpenRiskPct: 3,
    });

    expect(result.warnings.some((w) => w.code === "max-open-risk-exceeded")).toBe(true);
    expect(result.isValid).toBe(false);
  });

  it("blocks when too many trades are already open", () => {
    const result = calculatePosition({
      balance: 5000,
      riskPct: 1,
      direction: "LONG",
      entry: 65000,
      stopLoss: 64000,
      leverage: 5,
      openTradeCount: 3,
      maxOpenTrades: 3,
    });

    expect(result.warnings.some((w) => w.code === "max-open-trades-exceeded")).toBe(true);
  });

  it("locks trading when the daily loss limit is already reached", () => {
    const result = calculatePosition({
      balance: 5000,
      riskPct: 1,
      direction: "LONG",
      entry: 65000,
      stopLoss: 64000,
      leverage: 5,
      dailyLossUsedPct: 3.1,
      maxDailyLossPct: 3,
    });

    expect(result.warnings.some((w) => w.code === "daily-loss-limit-reached")).toBe(true);
    expect(result.isValid).toBe(false);
  });

  it("blocks when the required margin exceeds the balance", () => {
    // 50% of a 100 balance risked over a 100-point stop on a 1,000 entry
    // produces a ~497 notional position, which needs more margin than the
    // account holds.
    const result = calculatePosition({
      balance: 100,
      riskPct: 50,
      direction: "LONG",
      entry: 1000,
      stopLoss: 900,
      leverage: 1,
    });

    expect(result.margin).toBeGreaterThan(100);
    expect(result.warnings.some((w) => w.code === "margin-exceeds-balance")).toBe(true);
  });
});

describe("calculateResult", () => {
  it("calculates the R multiple", () => {
    const result = calculateResult({
      direction: "SHORT",
      entry: 100,
      exit: 90,
      quantity: 1,
      fees: 0,
      riskAmount: 5,
    });

    expect(result.rMultiple).toBe(2);
    expect(result.grossPnl).toBe(10);
    expect(result.netPnl).toBe(10);
    expect(result.isWin).toBe(true);
  });

  it("subtracts fees and adds funding from the gross result", () => {
    const result = calculateResult({
      direction: "LONG",
      entry: 100,
      exit: 110,
      quantity: 2,
      fees: 3,
      fundingFees: -1,
      riskAmount: 20,
    });

    expect(result.grossPnl).toBe(20);
    expect(result.netPnl).toBe(16);
    expect(result.rMultiple).toBeCloseTo(0.8, 4);
    expect(result.isWin).toBe(true);
  });

  it("treats received funding as a gain", () => {
    const result = calculateResult({
      direction: "LONG",
      entry: 100,
      exit: 100,
      quantity: 1,
      fees: 1,
      fundingFees: 2,
      riskAmount: 10,
    });

    expect(result.netPnl).toBe(1);
    expect(result.isWin).toBe(true);
  });

  it("reports a loss as a negative R multiple", () => {
    const result = calculateResult({
      direction: "LONG",
      entry: 100,
      exit: 90,
      quantity: 1,
      riskAmount: 10,
    });

    expect(result.netPnl).toBe(-10);
    expect(result.rMultiple).toBe(-1);
    expect(result.isWin).toBe(false);
  });

  it("returns null R when the risk amount is unknown or zero", () => {
    expect(
      calculateResult({ direction: "LONG", entry: 100, exit: 110, quantity: 1 })
        .rMultiple,
    ).toBeNull();
    expect(
      calculateResult({
        direction: "LONG",
        entry: 100,
        exit: 110,
        quantity: 1,
        riskAmount: 0,
      }).rMultiple,
    ).toBeNull();
  });

  it("computes the percentage of the balance at open", () => {
    const result = calculateResult({
      direction: "LONG",
      entry: 100,
      exit: 110,
      quantity: 1,
      riskAmount: 10,
      balanceAtOpen: 1000,
    });

    expect(result.pnlPct).toBeCloseTo(1, 4);
  });

  it("returns a null percentage when the balance at open is unknown", () => {
    expect(
      calculateResult({ direction: "LONG", entry: 100, exit: 110, quantity: 1 })
        .pnlPct,
    ).toBeNull();
  });
});

describe("calculateLiquidationPrice", () => {
  it("returns null at 1x and below", () => {
    expect(calculateLiquidationPrice(100, "LONG", 1)).toBeNull();
    expect(calculateLiquidationPrice(100, "LONG", 0.5)).toBeNull();
  });

  it("computes both directions", () => {
    expect(calculateLiquidationPrice(100, "LONG", 5, 0.5)).toBeCloseTo(80.5, 4);
    expect(calculateLiquidationPrice(100, "SHORT", 5, 0.5)).toBeCloseTo(119.5, 4);
  });
});

describe("calculateBreakEven", () => {
  it("moves against the trader by twice the fee", () => {
    expect(calculateBreakEven(100, "LONG", 0.05)).toBeCloseTo(100.1, 6);
    expect(calculateBreakEven(100, "SHORT", 0.05)).toBeCloseTo(99.9, 6);
  });
});

describe("roundTo", () => {
  it("rounds to the requested number of decimals", () => {
    expect(roundTo(1.23456789, 2)).toBe(1.23);
    expect(roundTo(1.235, 2)).toBe(1.24);
  });

  it("never returns negative zero", () => {
    expect(Object.is(roundTo(-0.0000001, 2), -0)).toBe(false);
  });

  it("passes through non-finite values", () => {
    expect(roundTo(Number.NaN)).toBeNaN();
    expect(roundTo(Number.POSITIVE_INFINITY)).toBe(Number.POSITIVE_INFINITY);
  });
});

describe("hasBlockingWarning", () => {
  it("detects error severity warnings", () => {
    expect(
      hasBlockingWarning([{ code: "a", message: "b", severity: "warning" }]),
    ).toBe(false);
    expect(
      hasBlockingWarning([{ code: "a", message: "b", severity: "error" }]),
    ).toBe(true);
  });
});
