"use server";

import { db } from "@/lib/db";
import { getCurrentBalance, getSettings } from "@/lib/journal";
import { calculateResult, calculatePosition } from "@/lib/calc";
import { tradeSchema, closeTradeSchema, reviewAfterCloseSchema } from "@/lib/validators";
import type { Prisma } from "@prisma/client";

export type TradeWithRelations = Prisma.TradeGetPayload<{
  include: { strategy: true; tags: { include: { tag: true } }; checkIns: true };
}>;

const tradeInclude = {
  strategy: true,
  tags: { include: { tag: true } },
  checkIns: { orderBy: { createdAt: "desc" as const } },
};

export async function getJournalData() {
  const settings = await getSettings();
  const [trades, cashFlows, strategies, tags, dailyLogs, reviews] = await Promise.all([
    db.trade.findMany({
      include: tradeInclude,
      orderBy: { openedAt: "desc" },
    }),
    db.cashFlow.findMany({ orderBy: { createdAt: "desc" } }),
    db.strategy.findMany({ orderBy: { name: "asc" } }),
    db.tag.findMany({ orderBy: { name: "asc" } }),
    db.dailyLog.findMany({ orderBy: { date: "desc" } }),
    db.review.findMany({ orderBy: { periodStart: "desc" } }),
  ]);
  return { trades, settings, cashFlows, strategies, tags, dailyLogs, reviews };
}

function rrFrom(tp: number | null | undefined, entry: number, sl: number): number | null {
  if (!tp) return null;
  const sd = Math.abs(entry - sl);
  return sd > 0 ? Math.abs(tp - entry) / sd : null;
}

export async function createTrade(raw: unknown): Promise<{ ok: boolean; id?: number; error?: string }> {
  try {
    const data = tradeSchema.parse(raw);
    const settings = await getSettings();
    const balance = await getCurrentBalance();
    const positionValue = data.quantity * data.entryPrice;
    const isFutures = data.marketType === "FUTURES";
    const leverage = isFutures ? data.leverage : 1;
    const plannedRR = rrFrom(data.takeProfit1 ?? null, data.entryPrice, data.stopLoss);
    const status = data.status;

    const liqPrice =
      data.liqPrice ??
      (isFutures && leverage > 1
        ? calculatePosition({
            balance,
            riskAmount: data.riskAmount,
            direction: data.direction,
            entry: data.entryPrice,
            stopLoss: data.stopLoss,
            leverage,
            feePct: settings?.defaultTakerFeePct ?? 0.055,
            maintenanceMarginPct: settings?.maintenanceMarginPct ?? 0.5,
          }).liquidationPrice
        : null);

    const trade = await db.trade.create({
      data: {
        symbol: data.symbol,
        exchange: data.exchange ?? "Bybit",
        marketType: data.marketType,
        direction: data.direction,
        status,
        strategyId: data.strategyId ?? null,
        timeframe: data.timeframe ?? null,
        marketTrend: data.marketTrend ?? null,
        plannedEntry: data.plannedEntry ?? null,
        stopLoss: data.stopLoss,
        takeProfit1: data.takeProfit1 ?? null,
        takeProfit2: data.takeProfit2 ?? null,
        takeProfit3: data.takeProfit3 ?? null,
        plannedRR,
        riskAmount: data.riskAmount,
        riskPct: balance > 0 ? (data.riskAmount / balance) * 100 : null,
        balanceAtOpen: status === "OPEN" ? balance : null,
        thesis: data.thesis ?? null,
        invalidation: data.invalidation ?? null,
        entryPrice: data.entryPrice,
        quantity: data.quantity,
        positionValue,
        leverage,
        margin: positionValue / leverage,
        marginMode: data.marginMode ?? null,
        orderType: data.orderType ?? null,
        liqPrice,
        emotionBefore: data.emotionBefore ?? null,
        emotionBeforeTag: data.emotionBeforeTag ?? null,
        checklistPassed: data.checklistPassed ?? null,
        notes: data.notes ?? null,
        openedAt: data.openedAt ? new Date(data.openedAt) : new Date(),
        tags: data.tagIds?.length
          ? { create: data.tagIds.map((tagId) => ({ tagId })) }
          : undefined,
      },
    });
    return { ok: true, id: trade.id };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Invalid trade data" };
  }
}

export async function updateTrade(
  id: number,
  raw: unknown
): Promise<{ ok: boolean; error?: string }> {
  try {
    const data = tradeSchema.parse(raw);
    const positionValue = data.quantity * data.entryPrice;
    const leverage = data.marketType === "FUTURES" ? data.leverage : 1;
    const plannedRR = rrFrom(data.takeProfit1 ?? null, data.entryPrice, data.stopLoss);

    await db.trade.update({
      where: { id },
      data: {
        symbol: data.symbol,
        exchange: data.exchange ?? "Bybit",
        marketType: data.marketType,
        direction: data.direction,
        strategyId: data.strategyId ?? null,
        timeframe: data.timeframe ?? null,
        marketTrend: data.marketTrend ?? null,
        plannedEntry: data.plannedEntry ?? null,
        stopLoss: data.stopLoss,
        takeProfit1: data.takeProfit1 ?? null,
        takeProfit2: data.takeProfit2 ?? null,
        takeProfit3: data.takeProfit3 ?? null,
        plannedRR,
        riskAmount: data.riskAmount,
        thesis: data.thesis ?? null,
        invalidation: data.invalidation ?? null,
        entryPrice: data.entryPrice,
        quantity: data.quantity,
        positionValue,
        leverage,
        margin: positionValue / leverage,
        marginMode: data.marginMode ?? null,
        orderType: data.orderType ?? null,
        liqPrice: data.liqPrice ?? null,
        emotionBefore: data.emotionBefore ?? null,
        emotionBeforeTag: data.emotionBeforeTag ?? null,
        checklistPassed: data.checklistPassed ?? null,
        notes: data.notes ?? null,
        tags: {
          deleteMany: {},
          create: data.tagIds?.length ? data.tagIds.map((tagId) => ({ tagId })) : [],
        },
      },
    });
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Invalid trade data" };
  }
}

/** PLANNED → OPEN: snapshot balance at open time */
export async function openPlannedTrade(id: number): Promise<{ ok: boolean; error?: string }> {
  try {
    const balance = await getCurrentBalance();
    const t = await db.trade.findUniqueOrThrow({ where: { id } });
    await db.trade.update({
      where: { id },
      data: {
        status: "OPEN",
        openedAt: new Date(),
        balanceAtOpen: balance,
        riskPct: balance > 0 ? (t.riskAmount / balance) * 100 : null,
      },
    });
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Failed to open trade" };
  }
}

export async function closeTrade(
  id: number,
  raw: unknown
): Promise<{ ok: boolean; error?: string }> {
  try {
    const input = closeTradeSchema.parse(raw);
    const t = await db.trade.findUniqueOrThrow({ where: { id } });
    const r = calculateResult({
      direction: t.direction as "LONG" | "SHORT",
      entry: t.entryPrice,
      exit: input.exitPrice,
      quantity: t.quantity,
      fees: input.fees,
      fundingFees: input.fundingFees,
      riskAmount: t.riskAmount,
      balanceAtOpen: t.balanceAtOpen ?? undefined,
    });
    await db.trade.update({
      where: { id },
      data: {
        status: "CLOSED",
        closedAt: input.closedAt ? new Date(input.closedAt) : new Date(),
        avgExitPrice: input.exitPrice,
        exitReason: input.exitReason,
        fees: input.fees,
        fundingFees: input.fundingFees,
        maxFavorable: input.maxFavorable ?? null,
        maxAdverse: input.maxAdverse ?? null,
        ...r,
      },
    });
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Failed to close trade" };
  }
}

export async function updateTradeReview(
  id: number,
  raw: unknown
): Promise<{ ok: boolean; error?: string }> {
  try {
    const data = reviewAfterCloseSchema.parse(raw);
    await db.trade.update({
      where: { id },
      data: {
        followedPlan: data.followedPlan ?? null,
        setupQuality: data.setupQuality ?? null,
        executionRating: data.executionRating ?? null,
        mistakes: data.mistakes?.length ? data.mistakes.join(",") : null,
        emotionAfterTag: data.emotionAfterTag ?? null,
        lessons: data.lessons ?? null,
        notes: data.notes ?? null,
      },
    });
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Failed to save review" };
  }
}

export async function deleteTrade(id: number): Promise<{ ok: boolean }> {
  await db.trade.delete({ where: { id } });
  return { ok: true };
}

export async function cancelTrade(id: number): Promise<{ ok: boolean; error?: string }> {
  try {
    await db.trade.update({ where: { id }, data: { status: "CANCELLED" } });
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Failed to cancel" };
  }
}
