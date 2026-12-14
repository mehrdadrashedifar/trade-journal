import "server-only";

import { live } from "@/lib/queries/live";

export interface TradeSummary {
  id: number;
  symbol: string;
  direction: string;
  status: string;
  entryPrice: number;
  quantity: number;
  riskAmount: number;
  netPnl: number | null;
  rMultiple: number | null;
  openedAt: Date;
  closedAt: Date | null;
  strategyName: string | null;
  emotionBeforeTag: string | null;
}

export interface TradeCounts {
  total: number;
  open: number;
  closed: number;
}

export function countTrades(): Promise<TradeCounts> {
  return live(async (db) => {
    const [total, open, closed] = await Promise.all([
      db.trade.count(),
      db.trade.count({ where: { status: "OPEN" } }),
      db.trade.count({ where: { status: "CLOSED" } }),
    ]);
    return { total, open, closed };
  });
}

export function listRecentTrades(limit = 5): Promise<TradeSummary[]> {
  return live(async (db) => {
    const trades = await db.trade.findMany({
      take: limit,
      orderBy: { openedAt: "desc" },
      select: {
        id: true,
        symbol: true,
        direction: true,
        status: true,
        entryPrice: true,
        quantity: true,
        riskAmount: true,
        netPnl: true,
        rMultiple: true,
        openedAt: true,
        closedAt: true,
        emotionBeforeTag: true,
        strategy: { select: { name: true } },
      },
    });

    return trades.map((trade) => ({
      id: trade.id,
      symbol: trade.symbol,
      direction: trade.direction,
      status: trade.status,
      entryPrice: trade.entryPrice,
      quantity: trade.quantity,
      riskAmount: trade.riskAmount,
      netPnl: trade.netPnl,
      rMultiple: trade.rMultiple,
      openedAt: trade.openedAt,
      closedAt: trade.closedAt,
      strategyName: trade.strategy?.name ?? null,
      emotionBeforeTag: trade.emotionBeforeTag,
    }));
  });
}
