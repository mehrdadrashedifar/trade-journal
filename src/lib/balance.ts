/**
 * Account balance and risk-state maths.
 *
 * The current balance is derived, never stored:
 *
 *     balance = startingBalance + Σ netPnl (closed) + Σ deposits − Σ withdrawals
 *
 * `Trade.balanceAtOpen` is snapshotted when a trade opens so that historical
 * risk percentages stay accurate.
 */
import { formatInTimeZone } from "date-fns-tz";

import type { CalculationWarning } from "@/lib/calc";

export interface RiskSettingsLike {
  startingBalance: number;
  currency: string;
  timezone: string;
  riskPerTradePct: number;
  maxDailyLossPct: number;
  maxWeeklyLossPct: number;
  maxOpenRiskPct: number;
  maxOpenTrades: number;
  maxLeverage: number;
  minRR: number;
  maxConsecLosses: number;
}

export interface ClosedTradeLike {
  id: number;
  closedAt: Date | null;
  netPnl: number | null;
}

export interface OpenTradeLike {
  id: number;
  riskAmount: number;
}

export interface CashFlowLike {
  type: string;
  amount: number;
}

export interface RiskStateInput {
  settings: RiskSettingsLike;
  closedTrades: ClosedTradeLike[];
  openTrades: OpenTradeLike[];
  cashFlows: CashFlowLike[];
  /** Reference point for "today" / "this week". */
  now: Date;
}

export interface RiskState {
  startingBalance: number;
  currency: string;
  timezone: string;

  /** Net PnL of all closed trades. */
  closedPnlTotal: number;
  /** Net of deposits and withdrawals. */
  cashFlowTotal: number;
  /** `startingBalance + closedPnlTotal + cashFlowTotal`. */
  balance: number;

  dailyPnl: number;
  /** Loss today as a positive percentage of the balance (0 when in profit). */
  dailyLossPct: number;
  dailyLossLimitPct: number;
  dailyLimitReached: boolean;

  weeklyPnl: number;
  weeklyLossPct: number;
  weeklyLossLimitPct: number;
  weeklyLimitReached: boolean;

  /** Sum of the initial risk of all open trades. */
  openRiskAmount: number;
  openRiskPct: number;
  maxOpenRiskPct: number;
  openTradeCount: number;
  maxOpenTrades: number;

  consecutiveLosses: number;
  maxConsecutiveLosses: number;
  streakLimitReached: boolean;

  /** `false` when any hard limit blocks opening a new trade. */
  canOpenTrade: boolean;
  warnings: CalculationWarning[];
}

const DAY_FORMAT = "yyyy-MM-dd";
/** ISO week-numbering year + ISO week, e.g. `2026-43`. */
const WEEK_FORMAT = "GGGG-II";

/** `true` when both dates fall on the same calendar day in `timezone`. */
export function isSameDay(a: Date, b: Date, timezone: string): boolean {
  return (
    formatInTimeZone(a, timezone, DAY_FORMAT) ===
    formatInTimeZone(b, timezone, DAY_FORMAT)
  );
}

/** `true` when both dates fall in the same ISO week in `timezone`. */
export function isSameWeek(a: Date, b: Date, timezone: string): boolean {
  return (
    formatInTimeZone(a, timezone, WEEK_FORMAT) ===
    formatInTimeZone(b, timezone, WEEK_FORMAT)
  );
}

/**
 * Computes the account's balance and every risk rule that depends on it.
 *
 * All day/week bucketing happens in the timezone stored in the settings, so a
 * "daily loss limit" means the same thing regardless of where the server runs.
 */
export function computeRiskState(input: RiskStateInput): RiskState {
  const { settings, closedTrades, openTrades, cashFlows, now } = input;
  const timezone = settings.timezone || "UTC";

  const closedPnlTotal = closedTrades.reduce(
    (sum, trade) => sum + (trade.netPnl ?? 0),
    0,
  );

  const cashFlowTotal = cashFlows.reduce(
    (sum, flow) =>
      flow.type === "WITHDRAWAL" ? sum - flow.amount : sum + flow.amount,
    0,
  );

  const balance = settings.startingBalance + closedPnlTotal + cashFlowTotal;

  // --- Daily and weekly results ------------------------------------------
  const closedWithDate = closedTrades.filter(
    (trade): trade is ClosedTradeLike & { closedAt: Date } =>
      trade.closedAt !== null,
  );

  const dailyPnl = closedWithDate
    .filter((trade) => isSameDay(trade.closedAt, now, timezone))
    .reduce((sum, trade) => sum + (trade.netPnl ?? 0), 0);

  const weeklyPnl = closedWithDate
    .filter((trade) => isSameWeek(trade.closedAt, now, timezone))
    .reduce((sum, trade) => sum + (trade.netPnl ?? 0), 0);

  const dailyLossPct =
    balance > 0 && dailyPnl < 0 ? (Math.abs(dailyPnl) / balance) * 100 : 0;
  const weeklyLossPct =
    balance > 0 && weeklyPnl < 0 ? (Math.abs(weeklyPnl) / balance) * 100 : 0;

  // --- Open risk ----------------------------------------------------------
  const openRiskAmount = openTrades.reduce((sum, trade) => sum + trade.riskAmount, 0);
  const openRiskPct = balance > 0 ? (openRiskAmount / balance) * 100 : 0;

  // --- Losing streak ------------------------------------------------------
  // Walk the closed trades newest-first and count consecutive losses.
  const byCloseTime = [...closedWithDate].sort(
    (a, b) => b.closedAt.getTime() - a.closedAt.getTime(),
  );
  let consecutiveLosses = 0;
  for (const trade of byCloseTime) {
    if ((trade.netPnl ?? 0) < 0) consecutiveLosses += 1;
    else break;
  }

  const dailyLimitReached = dailyLossPct >= settings.maxDailyLossPct;
  const weeklyLimitReached = weeklyLossPct >= settings.maxWeeklyLossPct;
  const streakLimitReached = consecutiveLosses >= settings.maxConsecLosses;

  // --- Warnings -----------------------------------------------------------
  const warnings: CalculationWarning[] = [];
  if (dailyLimitReached) {
    warnings.push({
      code: "daily-loss-limit-reached",
      message: `Daily loss limit reached (${dailyLossPct.toFixed(2)}% of ${settings.maxDailyLossPct}%). Trading is locked for today.`,
      severity: "error",
    });
  }
  if (weeklyLimitReached) {
    warnings.push({
      code: "weekly-loss-limit-reached",
      message: `Weekly loss limit reached (${weeklyLossPct.toFixed(2)}% of ${settings.maxWeeklyLossPct}%).`,
      severity: "error",
    });
  }
  if (streakLimitReached) {
    warnings.push({
      code: "losing-streak",
      message: `${consecutiveLosses} losses in a row (limit ${settings.maxConsecLosses}). Pause and review.`,
      severity: "warning",
    });
  }
  if (openRiskPct > settings.maxOpenRiskPct) {
    warnings.push({
      code: "max-open-risk-exceeded",
      message: `Open risk is ${openRiskPct.toFixed(2)}%, above your ${settings.maxOpenRiskPct}% limit.`,
      severity: "error",
    });
  }
  if (openTrades.length >= settings.maxOpenTrades) {
    warnings.push({
      code: "max-open-trades-exceeded",
      message: `You have ${openTrades.length} open trades (max ${settings.maxOpenTrades}).`,
      severity: "warning",
    });
  }

  return {
    startingBalance: settings.startingBalance,
    currency: settings.currency,
    timezone,

    closedPnlTotal,
    cashFlowTotal,
    balance,

    dailyPnl,
    dailyLossPct,
    dailyLossLimitPct: settings.maxDailyLossPct,
    dailyLimitReached,

    weeklyPnl,
    weeklyLossPct,
    weeklyLossLimitPct: settings.maxWeeklyLossPct,
    weeklyLimitReached,

    openRiskAmount,
    openRiskPct,
    maxOpenRiskPct: settings.maxOpenRiskPct,
    openTradeCount: openTrades.length,
    maxOpenTrades: settings.maxOpenTrades,

    consecutiveLosses,
    maxConsecutiveLosses: settings.maxConsecLosses,
    streakLimitReached,

    canOpenTrade: !warnings.some((warning) => warning.severity === "error"),
    warnings,
  };
}
