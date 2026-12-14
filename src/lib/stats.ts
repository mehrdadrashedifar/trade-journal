// Analytics / statistics functions.
// Work on lightweight trade-like objects so they can run on client or server.

export interface TradeLike {
  id: number;
  symbol: string;
  direction: string;
  status: string;
  strategyId?: number | null;
  timeframe?: string | null;
  openedAt: Date | string;
  closedAt?: Date | string | null;
  entryPrice: number;
  quantity: number;
  positionValue: number;
  riskAmount: number;
  balanceAtOpen?: number | null;
  plannedRR?: number | null;
  netPnl?: number | null;
  grossPnl?: number | null;
  rMultiple?: number | null;
  fees: number;
  fundingFees: number;
  mistakes?: string | null;
  emotionBeforeTag?: string | null;
  emotionBefore?: number | null;
  emotionAfterTag?: string | null;
  exitReason?: string | null;
  followedPlan?: boolean | null;
  setupQuality?: number | null;
  executionRating?: number | null;
}

export interface EquityPoint {
  idx: number;
  date: string;
  equity: number;
  pnl: number;
}

export interface GroupStat {
  key: string;
  count: number;
  wins: number;
  winRate: number;
  totalPnl: number;
  totalR: number;
  avgR: number;
}

export interface OverallStats {
  totalClosed: number;
  wins: number;
  losses: number;
  winRate: number;
  avgWin: number;
  avgLoss: number;
  profitFactor: number;
  expectancyDollar: number;
  expectancyR: number;
  avgR: number;
  maxDrawdown: number;
  maxDrawdownPct: number;
  bestTrade: number;
  worstTrade: number;
  bestR: number;
  worstR: number;
  maxConsecWins: number;
  maxConsecLosses: number;
  avgHoldMinutes: number;
  totalFees: number;
  totalPnl: number;
  totalR: number;
}

export function toTime(d: Date | string | null | undefined): number {
  if (!d) return 0;
  return typeof d === "string" ? new Date(d).getTime() : d.getTime();
}

export function closedTrades<T extends TradeLike>(trades: T[]): T[] {
  return trades
    .filter((t) => t.status === "CLOSED")
    .sort((a, b) => toTime(a.closedAt) - toTime(b.closedAt));
}

/** Equity curve over closed trades only (cash flows excluded from performance). */
export function equityCurve(trades: TradeLike[], startingBalance: number): EquityPoint[] {
  const closed = closedTrades(trades);
  const points: EquityPoint[] = [];
  let equity = startingBalance;
  closed.forEach((t, i) => {
    equity += t.netPnl ?? 0;
    points.push({
      idx: i + 1,
      date: new Date(toTime(t.closedAt)).toISOString(),
      equity,
      pnl: t.netPnl ?? 0,
    });
  });
  return points;
}

export function overallStats(trades: TradeLike[], startingBalance: number): OverallStats {
  const closed = closedTrades(trades);
  const pnls = closed.map((t) => t.netPnl ?? 0);
  const rs = closed.map((t) => t.rMultiple ?? 0);

  const wins = pnls.filter((p) => p > 0);
  const losses = pnls.filter((p) => p < 0);
  const grossProfit = wins.reduce((a, b) => a + b, 0);
  const grossLoss = Math.abs(losses.reduce((a, b) => a + b, 0));
  const winRate = closed.length ? (wins.length / closed.length) * 100 : 0;
  const avgWin = wins.length ? grossProfit / wins.length : 0;
  const avgLoss = losses.length ? grossLoss / losses.length : 0;

  // Streaks
  let maxConsecWins = 0, maxConsecLosses = 0, cw = 0, cl = 0;
  for (const p of pnls) {
    if (p > 0) { cw++; cl = 0; } else if (p < 0) { cl++; cw = 0; }
    maxConsecWins = Math.max(maxConsecWins, cw);
    maxConsecLosses = Math.max(maxConsecLosses, cl);
  }

  // Max drawdown from equity curve
  let peak = startingBalance, maxDd = 0, maxDdPct = 0, equity = startingBalance;
  for (const t of closed) {
    equity += t.netPnl ?? 0;
    peak = Math.max(peak, equity);
    const dd = peak - equity;
    if (dd > maxDd) { maxDd = dd; maxDdPct = peak > 0 ? (dd / peak) * 100 : 0; }
  }

  // Average holding time
  const holds = closed
    .filter((t) => t.closedAt)
    .map((t) => toTime(t.closedAt) - toTime(t.openedAt))
    .filter((h) => h > 0);
  const avgHoldMinutes = holds.length ? holds.reduce((a, b) => a + b, 0) / holds.length / 60000 : 0;

  return {
    totalClosed: closed.length,
    wins: wins.length,
    losses: losses.length,
    winRate,
    avgWin,
    avgLoss,
    profitFactor: grossLoss > 0 ? grossProfit / grossLoss : grossProfit > 0 ? Infinity : 0,
    expectancyDollar: closed.length
      ? (winRate / 100) * avgWin - (1 - winRate / 100) * avgLoss
      : 0,
    expectancyR: rs.length ? rs.reduce((a, b) => a + b, 0) / rs.length : 0,
    avgR: rs.length ? rs.reduce((a, b) => a + b, 0) / rs.length : 0,
    maxDrawdown: maxDd,
    maxDrawdownPct: maxDdPct,
    bestTrade: pnls.length ? Math.max(...pnls) : 0,
    worstTrade: pnls.length ? Math.min(...pnls) : 0,
    bestR: rs.length ? Math.max(...rs) : 0,
    worstR: rs.length ? Math.min(...rs) : 0,
    maxConsecWins,
    maxConsecLosses,
    avgHoldMinutes,
    totalFees: closed.reduce((a, t) => a + (t.fees ?? 0) + (t.fundingFees ?? 0), 0),
    totalPnl: pnls.reduce((a, b) => a + b, 0),
    totalR: rs.reduce((a, b) => a + b, 0),
  };
}

export function groupStats(trades: TradeLike[], keyFn: (t: TradeLike) => string | null | undefined): GroupStat[] {
  const map = new Map<string, { pnl: number; r: number; wins: number; count: number }>();
  for (const t of closedTrades(trades)) {
    const key = keyFn(t);
    if (!key) continue;
    const cur = map.get(key) ?? { pnl: 0, r: 0, wins: 0, count: 0 };
    const pnl = t.netPnl ?? 0;
    cur.pnl += pnl;
    cur.r += t.rMultiple ?? 0;
    if (pnl > 0) cur.wins++;
    cur.count++;
    map.set(key, cur);
  }
  return Array.from(map.entries())
    .map(([key, v]) => ({
      key,
      count: v.count,
      wins: v.wins,
      winRate: (v.wins / v.count) * 100,
      totalPnl: v.pnl,
      totalR: v.r,
      avgR: v.count ? v.r / v.count : 0,
    }))
    .sort((a, b) => b.count - a.count);
}

/** R-multiple distribution histogram buckets. */
export function rDistribution(trades: TradeLike[]): { bucket: string; count: number }[] {
  const buckets = [
    { label: "≤ -2R", min: -Infinity, max: -2 },
    { label: "-2R..-1R", min: -2, max: -1 },
    { label: "-1R..0", min: -1, max: 0 },
    { label: "0..1R", min: 0, max: 1 },
    { label: "1R..2R", min: 1, max: 2 },
    { label: "2R..3R", min: 2, max: 3 },
    { label: "> 3R", min: 3, max: Infinity },
  ];
  const counts = new Array(buckets.length).fill(0);
  for (const t of closedTrades(trades)) {
    const r = t.rMultiple ?? 0;
    const i = buckets.findIndex((b) => r > b.min && r <= b.max);
    if (i >= 0) counts[i]++;
  }
  return buckets.map((b, i) => ({ bucket: b.label, count: counts[i] }));
}

/** Daily net PnL (closed trades grouped by close date). */
export function pnlByDay(trades: TradeLike[], limitDays = 30): { day: string; pnl: number; trades: number }[] {
  const map = new Map<string, { pnl: number; count: number }>();
  for (const t of closedTrades(trades)) {
    const d = new Date(toTime(t.closedAt));
    const day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    const cur = map.get(day) ?? { pnl: 0, count: 0 };
    cur.pnl += t.netPnl ?? 0;
    cur.count++;
    map.set(day, cur);
  }
  return Array.from(map.entries())
    .sort((a, b) => (a[0] < b[0] ? -1 : 1))
    .slice(-limitDays)
    .map(([day, v]) => ({ day, pnl: v.pnl, trades: v.count }));
}

export function isWin(t: TradeLike): boolean {
  return (t.netPnl ?? 0) > 0;
}

export function mistakeList(t: TradeLike): string[] {
  return (t.mistakes ?? "").split(",").map((s) => s.trim()).filter(Boolean);
}
