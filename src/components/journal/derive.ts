// Client-side derived values from journal data
import { startOfDay, startOfWeek, startOfMonth } from "date-fns";
import type { JournalData, TradeWithRelations } from "./store";
import { overallStats, closedTrades, type TradeLike } from "@/lib/stats";

export interface Derived {
  balance: number;
  currency: string;
  closedPnl: number;
  deposits: number;
  withdrawals: number;
  openTrades: TradeWithRelations[];
  plannedTrades: TradeWithRelations[];
  openRisk: number;
  openRiskPct: number;
  todayPnl: number;
  weekPnl: number;
  monthPnl: number;
  dailyLossUsed: number;
  dailyLossMax: number;
  dailyLossPctUsed: number;
  weeklyLossUsed: number;
  weeklyLossMax: number;
  consecLosses: number;
  warnings: { level: "danger" | "warning"; text: string }[];
  stats: ReturnType<typeof overallStats>;
}

export function computeDerived(data: JournalData): Derived {
  const settings = data.settings!;
  const closed = closedTrades(data.trades as unknown as TradeLike[]) as TradeWithRelations[];
  const closedPnl = closed.reduce((a, t) => a + (t.netPnl ?? 0), 0);
  const deposits = data.cashFlows
    .filter((c) => c.type === "DEPOSIT")
    .reduce((a, c) => a + c.amount, 0);
  const withdrawals = data.cashFlows
    .filter((c) => c.type === "WITHDRAWAL")
    .reduce((a, c) => a + c.amount, 0);
  const balance = settings.startingBalance + closedPnl + deposits - withdrawals;

  const openTrades = data.trades.filter((t) => t.status === "OPEN");
  const plannedTrades = data.trades.filter((t) => t.status === "PLANNED");
  const openRisk = openTrades.reduce((a, t) => a + (t.riskAmount ?? 0), 0);
  const openRiskPct = balance > 0 ? (openRisk / balance) * 100 : 0;

  const now = new Date();
  const t0 = startOfDay(now).getTime();
  const w0 = startOfWeek(now, { weekStartsOn: 1 }).getTime();
  const m0 = startOfMonth(now).getTime();
  const sumPnlSince = (ts: number) =>
    closed
      .filter((t) => new Date(t.closedAt as unknown as string).getTime() >= ts)
      .reduce((a, t) => a + (t.netPnl ?? 0), 0);

  const todayPnl = sumPnlSince(t0);
  const weekPnl = sumPnlSince(w0);
  const monthPnl = sumPnlSince(m0);

  const dailyLossUsed = Math.max(0, -todayPnl);
  const dailyLossMax = (settings.maxDailyLossPct / 100) * balance;
  const dailyLossPctUsed = balance > 0 ? Math.min(100, (dailyLossUsed / dailyLossMax) * 100) : 0;
  const weeklyLossUsed = Math.max(0, -weekPnl);
  const weeklyLossMax = (settings.maxWeeklyLossPct / 100) * balance;

  // Consecutive losses counting from the most recent closed trade
  let consecLosses = 0;
  for (let i = closed.length - 1; i >= 0; i--) {
    if ((closed[i].netPnl ?? 0) < 0) consecLosses++;
    else break;
  }

  const warnings: Derived["warnings"] = [];
  if (dailyLossMax > 0 && todayPnl <= -dailyLossMax)
    warnings.push({
      level: "danger",
      text: `Daily loss limit reached (${settings.maxDailyLossPct}%). Trading locked for today — override only with a written reason.`,
    });
  if (weeklyLossMax > 0 && weekPnl <= -weeklyLossMax)
    warnings.push({
      level: "danger",
      text: `Weekly loss limit reached (${settings.maxWeeklyLossPct}%). Consider stopping for the week.`,
    });
  if (openRiskPct > settings.maxOpenRiskPct)
    warnings.push({
      level: "warning",
      text: `Open risk ${openRiskPct.toFixed(1)}% exceeds your max ${settings.maxOpenRiskPct}%.`,
    });
  if (openTrades.length > settings.maxOpenTrades)
    warnings.push({
      level: "warning",
      text: `${openTrades.length} open trades exceeds your limit of ${settings.maxOpenTrades}.`,
    });
  if (consecLosses >= settings.maxConsecLosses)
    warnings.push({
      level: "danger",
      text: `${consecLosses} losses in a row (limit ${settings.maxConsecLosses}). Pause and reassess — tilt risk.`,
    });

  const stats = overallStats(data.trades as unknown as TradeLike[], settings.startingBalance);

  return {
    balance,
    currency: settings.currency,
    closedPnl,
    deposits,
    withdrawals,
    openTrades,
    plannedTrades,
    openRisk,
    openRiskPct,
    todayPnl,
    weekPnl,
    monthPnl,
    dailyLossUsed,
    dailyLossMax,
    dailyLossPctUsed,
    weeklyLossUsed,
    weeklyLossMax,
    consecLosses,
    warnings,
    stats,
  };
}
