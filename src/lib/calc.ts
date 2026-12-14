// Money-management & PnL formulas
// All pct inputs are in "percent" units (e.g. feePct 0.055 means 0.055%).

export type Direction = "LONG" | "SHORT";

export interface SizeInput {
  balance: number;
  riskPct?: number; // use either riskPct or riskAmount
  riskAmount?: number;
  direction: Direction;
  entry: number;
  stopLoss: number;
  takeProfits?: number[];
  leverage: number;
  feePct: number; // per side, e.g. 0.055
  maintenanceMarginPct?: number; // e.g. 0.5
}

export interface SizeResult {
  riskAmount: number;
  stopDistance: number;
  stopDistancePct: number;
  quantity: number;
  positionValue: number;
  margin: number;
  marginPctOfBalance: number;
  liquidationPrice: number;
  breakEven: number;
  estFees: number;
  targets: { price: number; rr: number; profit: number }[];
  warnings: string[];
}

export function calculatePosition(i: SizeInput): SizeResult {
  const warnings: string[] = [];
  const fee = i.feePct / 100;
  const mmr = (i.maintenanceMarginPct ?? 0.5) / 100;
  const lev = Math.max(1, i.leverage || 1);

  const riskAmount = i.riskAmount ?? i.balance * ((i.riskPct ?? 1) / 100);
  const stopDistance = Math.abs(i.entry - i.stopLoss);

  // Validate SL side
  if (i.direction === "LONG" && i.stopLoss >= i.entry)
    warnings.push("Stop loss must be below entry for a LONG.");
  if (i.direction === "SHORT" && i.stopLoss <= i.entry)
    warnings.push("Stop loss must be above entry for a SHORT.");

  // Fee-inclusive size: loss at SL = qty*(distance) + fees on entry & SL exit
  const perUnitLoss = stopDistance + i.entry * fee + i.stopLoss * fee;
  const quantity = perUnitLoss > 0 ? riskAmount / perUnitLoss : 0;

  const positionValue = quantity * i.entry;
  const margin = positionValue / lev;

  const liquidationPrice =
    i.direction === "LONG"
      ? i.entry * (1 - 1 / lev + mmr)
      : i.entry * (1 + 1 / lev - mmr);

  const breakEven =
    i.direction === "LONG" ? i.entry * (1 + 2 * fee) : i.entry * (1 - 2 * fee);

  const estFees = quantity * i.entry * fee + quantity * i.stopLoss * fee;

  const targets = (i.takeProfits ?? [])
    .filter((tp) => tp > 0)
    .map((tp) => {
      const dist = Math.abs(tp - i.entry);
      const gross = dist * quantity;
      const fees = quantity * i.entry * fee + quantity * tp * fee;
      return { price: tp, rr: stopDistance ? dist / stopDistance : 0, profit: gross - fees };
    });

  // Liquidation before stop-loss? (only meaningful when SL is on the correct side)
  const slCorrectSide =
    i.direction === "LONG" ? i.stopLoss < i.entry : i.stopLoss > i.entry;
  if (slCorrectSide) {
    const liqBeforeSL =
      i.direction === "LONG" ? liquidationPrice >= i.stopLoss : liquidationPrice <= i.stopLoss;
    if (liqBeforeSL)
      warnings.push("Liquidation price is hit before your stop loss. Lower leverage.");
  }

  if (margin > i.balance) warnings.push("Required margin exceeds balance.");

  return {
    riskAmount,
    stopDistance,
    stopDistancePct: i.entry ? (stopDistance / i.entry) * 100 : 0,
    quantity,
    positionValue,
    margin,
    marginPctOfBalance: i.balance ? (margin / i.balance) * 100 : 0,
    liquidationPrice,
    breakEven,
    estFees,
    targets,
    warnings,
  };
}

// ---------- Result calculation when closing ----------
export function calculateResult(p: {
  direction: Direction;
  entry: number;
  exit: number;
  quantity: number;
  fees: number;
  fundingFees?: number;
  riskAmount: number;
  balanceAtOpen?: number;
}) {
  const diff = p.direction === "LONG" ? p.exit - p.entry : p.entry - p.exit;
  const grossPnl = diff * p.quantity;
  const netPnl = grossPnl - p.fees + (p.fundingFees ?? 0);
  const rMultiple = p.riskAmount ? netPnl / p.riskAmount : 0;
  const pnlPct = p.balanceAtOpen ? (netPnl / p.balanceAtOpen) * 100 : undefined;
  return { grossPnl, netPnl, rMultiple, pnlPct };
}

// Planned R:R for a single TP
export function plannedRR(direction: Direction, entry: number, tp: number, stopLoss: number): number {
  const dist = Math.abs(tp - entry);
  const sd = Math.abs(entry - stopLoss);
  return sd > 0 ? dist / sd : 0;
}
