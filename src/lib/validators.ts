import { z } from "zod";

export const tradeSchema = z
  .object({
    symbol: z.string().min(2).transform((s) => s.toUpperCase().trim()),
    exchange: z.string().default("Bybit"),
    marketType: z.enum(["SPOT", "FUTURES"]),
    direction: z.enum(["LONG", "SHORT"]),
    strategyId: z.coerce.number().int().positive().optional().nullable(),
    timeframe: z.string().optional().nullable(),
    marketTrend: z.string().optional().nullable(),
    plannedEntry: z.coerce.number().positive().optional().nullable(),
    entryPrice: z.coerce.number().positive(),
    stopLoss: z.coerce.number().positive(), // mandatory — app refuses trades without SL
    takeProfit1: z.coerce.number().positive().optional().nullable(),
    takeProfit2: z.coerce.number().positive().optional().nullable(),
    takeProfit3: z.coerce.number().positive().optional().nullable(),
    quantity: z.coerce.number().positive(),
    leverage: z.coerce.number().min(1).default(1),
    marginMode: z.string().optional().nullable(),
    orderType: z.string().optional().nullable(),
    liqPrice: z.coerce.number().positive().optional().nullable(),
    riskAmount: z.coerce.number().positive(),
    riskPct: z.coerce.number().optional().nullable(),
    thesis: z.string().optional().nullable(),
    invalidation: z.string().optional().nullable(),
    tagIds: z.array(z.coerce.number()).optional().default([]),
    status: z.enum(["PLANNED", "OPEN"]).default("OPEN"),
    emotionBefore: z.coerce.number().min(1).max(10).optional().nullable(),
    emotionBeforeTag: z.string().optional().nullable(),
    checklistPassed: z.boolean().optional().nullable(),
    notes: z.string().optional().nullable(),
    openedAt: z.string().optional().nullable(),
  })
  .refine(
    (d) =>
      d.direction === "LONG" ? d.stopLoss < d.entryPrice : d.stopLoss > d.entryPrice,
    { message: "Stop loss is on the wrong side of entry", path: ["stopLoss"] }
  );

export type TradeInput = z.infer<typeof tradeSchema>;

export const closeTradeSchema = z.object({
  exitPrice: z.coerce.number().positive(),
  fees: z.coerce.number().min(0).default(0),
  fundingFees: z.coerce.number().default(0),
  exitReason: z.enum(["TP", "SL", "MANUAL", "BREAKEVEN", "TRAILING", "TIMEOUT"]),
  closedAt: z.string().optional().nullable(),
  maxFavorable: z.coerce.number().positive().optional().nullable(),
  maxAdverse: z.coerce.number().positive().optional().nullable(),
});

export const reviewAfterCloseSchema = z.object({
  followedPlan: z.boolean().optional().nullable(),
  setupQuality: z.coerce.number().int().min(1).max(5).optional().nullable(),
  executionRating: z.coerce.number().int().min(1).max(5).optional().nullable(),
  mistakes: z.array(z.string()).optional().default([]),
  emotionAfterTag: z.string().optional().nullable(),
  lessons: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
});

export const checkInSchema = z.object({
  tradeId: z.coerce.number().int().positive(),
  phase: z.enum(["BEFORE", "DURING", "AFTER"]),
  emotion: z.string().min(1),
  intensity: z.coerce.number().min(1).max(10),
  situation: z.string().optional().nullable(),
  urge: z.string().optional().nullable(),
  actionTaken: z.string().optional().nullable(),
  priceAtTime: z.coerce.number().positive().optional().nullable(),
  note: z.string().optional().nullable(),
  physical: z.string().optional().nullable(),
});

export const riskSettingsSchema = z.object({
  startingBalance: z.coerce.number().positive(),
  currency: z.string().min(1).max(10),
  riskPerTradePct: z.coerce.number().positive(),
  maxDailyLossPct: z.coerce.number().positive(),
  maxWeeklyLossPct: z.coerce.number().positive(),
  maxOpenRiskPct: z.coerce.number().positive(),
  maxOpenTrades: z.coerce.number().int().min(1),
  maxLeverage: z.coerce.number().min(1),
  defaultTakerFeePct: z.coerce.number().min(0),
  defaultMakerFeePct: z.coerce.number().min(0),
  maintenanceMarginPct: z.coerce.number().min(0),
  minRR: z.coerce.number().min(0),
  maxConsecLosses: z.coerce.number().int().min(1),
});

export const strategySchema = z.object({
  name: z.string().min(1).max(60),
  description: z.string().optional().nullable(),
  rules: z.string().optional().nullable(),
});

export const tagSchema = z.object({
  name: z.string().min(1).max(40),
});

export const cashFlowSchema = z.object({
  type: z.enum(["DEPOSIT", "WITHDRAWAL"]),
  amount: z.coerce.number().positive(),
  note: z.string().optional().nullable(),
});

export const dailyLogSchema = z.object({
  date: z.string(), // yyyy-MM-dd
  sleepHours: z.coerce.number().min(0).max(24).optional().nullable(),
  mood: z.coerce.number().int().min(1).max(10).optional().nullable(),
  stress: z.coerce.number().int().min(1).max(10).optional().nullable(),
  focus: z.coerce.number().int().min(1).max(10).optional().nullable(),
  planForDay: z.string().optional().nullable(),
  reviewOfDay: z.string().optional().nullable(),
  followedRules: z.boolean().optional().nullable(),
});

export const reviewSchema = z.object({
  type: z.enum(["WEEKLY", "MONTHLY"]),
  periodStart: z.string(),
  periodEnd: z.string(),
  wentWell: z.string().optional().nullable(),
  wentBadly: z.string().optional().nullable(),
  patterns: z.string().optional().nullable(),
  actionPlan: z.string().optional().nullable(),
});
