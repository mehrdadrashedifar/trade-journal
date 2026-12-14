import type { TradeStatsRecord } from "@/lib/stats";

let nextId = 1;

/** Resets the id counter so each test file starts from a known state. */
export function resetTradeIds() {
  nextId = 1;
}

export interface TradeOverrides extends Partial<TradeStatsRecord> {
  netPnl?: number | null;
  rMultiple?: number | null;
  closedAt?: Date | null;
  fees?: number | null;
  fundingFees?: number | null;
  strategyName?: string | null;
  emotionBeforeTag?: string | null;
  symbol?: string | null;
  mistakes?: string[] | null;
}

/**
 * Reads an override, distinguishing "not provided" from "explicitly null".
 *
 * `??` cannot be used here: `null ?? fallback` yields the fallback, which
 * would make it impossible to build a trade with, say, a null `closedAt`.
 */
function pick<T>(overrides: TradeOverrides, key: keyof TradeOverrides, fallback: T): T {
  return key in overrides ? (overrides[key] as T) : fallback;
}

/**
 * Builds a closed trade for tests.
 *
 * Defaults describe a small win: 50 risked, 100 profit, 2R.
 */
export function makeTrade(overrides: TradeOverrides = {}): TradeStatsRecord {
  const openedAt = pick(overrides, "openedAt", new Date("2026-01-05T10:00:00.000Z"));
  const closedAt = pick(
    overrides,
    "closedAt",
    new Date(openedAt.getTime() + 60 * 60 * 1000),
  );

  return {
    id: pick(overrides, "id", nextId++),
    openedAt,
    closedAt,
    netPnl: pick(overrides, "netPnl", 100),
    rMultiple: pick(overrides, "rMultiple", 2),
    riskAmount: pick(overrides, "riskAmount", 50),
    fees: pick(overrides, "fees", 0),
    fundingFees: pick(overrides, "fundingFees", 0),
    symbol: pick(overrides, "symbol", "BTCUSDT"),
    direction: pick(overrides, "direction", "LONG"),
    timeframe: pick(overrides, "timeframe", "1h"),
    strategyName: pick(overrides, "strategyName", "Breakout"),
    emotionBeforeTag: pick(overrides, "emotionBeforeTag", "CALM"),
    mistakes: pick(overrides, "mistakes", [] as string[] | null),
  };
}

/** Builds a trade with an explicit net PnL and a matching R multiple. */
export function makeTradeWithPnl(
  netPnl: number,
  riskAmount = 50,
  overrides: TradeOverrides = {},
): TradeStatsRecord {
  const rMultiple =
    "rMultiple" in overrides
      ? overrides.rMultiple
      : riskAmount === 0
        ? null
        : netPnl / riskAmount;

  return makeTrade({ ...overrides, netPnl, rMultiple, riskAmount });
}

/** Builds a sequence of trades, one per day, starting at the given date. */
export function makeTradeSeries(
  pnls: number[],
  startDate = new Date("2026-01-05T12:00:00.000Z"),
  dayStepMs = 24 * 60 * 60 * 1000,
): TradeStatsRecord[] {
  return pnls.map((pnl, index) =>
    makeTradeWithPnl(pnl, 50, {
      openedAt: new Date(startDate.getTime() + index * dayStepMs),
      closedAt: new Date(startDate.getTime() + (index * dayStepMs + 60 * 60 * 1000)),
    }),
  );
}
