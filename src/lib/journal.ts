// Server-side data helpers (do NOT import from client components)
import { db } from "@/lib/db";

const DEFAULT_STRATEGIES = [
  {
    name: "Breakout",
    description: "Trade breaks of key levels with volume confirmation",
    rules:
      "1. Level clearly defined on 4h\n2. Volume spike on the break\n3. Retest holds before entry\n4. SL below retest level",
  },
  {
    name: "Liquidity sweep",
    description: "Sweep of stops beyond obvious level, then reversal",
    rules:
      "1. Obvious equal highs/lows on HTF\n2. Sweep + strong rejection candle\n3. Confirmation on entry TF\n4. SL beyond the sweep wick",
  },
  {
    name: "Trend pullback",
    description: "Buy dips / sell rips in an established trend",
    rules:
      "1. HTF trend clearly up/down\n2. Pullback to value area / EMA\n3. Momentum shift on entry TF\n4. SL below swing point",
  },
];

export async function ensureSeed() {
  const settings = await db.riskSettings.findUnique({ where: { id: 1 } });
  if (!settings) {
    await db.riskSettings.create({ data: { id: 1 } });
  }
  const strategyCount = await db.strategy.count();
  if (strategyCount === 0) {
    await db.strategy.createMany({ data: DEFAULT_STRATEGIES });
  }
}

export async function getSettings() {
  await ensureSeed();
  return db.riskSettings.findUnique({ where: { id: 1 } });
}

/** currentBalance = startingBalance + Σ netPnl (CLOSED trades) + Σ deposits − Σ withdrawals */
export async function getCurrentBalance(): Promise<number> {
  const settings = await getSettings();
  const agg = await db.trade.aggregate({
    where: { status: "CLOSED" },
    _sum: { netPnl: true },
  });
  const deposits = await db.cashFlow.aggregate({
    where: { type: "DEPOSIT" },
    _sum: { amount: true },
  });
  const withdrawals = await db.cashFlow.aggregate({
    where: { type: "WITHDRAWAL" },
    _sum: { amount: true },
  });
  const cash = (deposits._sum.amount ?? 0) - (withdrawals._sum.amount ?? 0);
  return (settings?.startingBalance ?? 0) + (agg._sum.netPnl ?? 0) + cash;
}
