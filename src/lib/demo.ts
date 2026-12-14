// Demo data generator — realistic sample journal entries (server-side only)
import { db } from "@/lib/db";
import { getSettings, getCurrentBalance } from "@/lib/journal";
import { calculatePosition } from "@/lib/calc";

const HOUR = 3600_000;
const DAY = 24 * HOUR;

function at(daysAgo: number, hour = 10, minute = 0): Date {
  const d = new Date();
  d.setHours(hour, minute, 0, 0);
  return new Date(d.getTime() - daysAgo * DAY);
}

interface DemoSpec {
  symbol: string;
  direction: "LONG" | "SHORT";
  entry: number;
  stopDistPct: number; // stop distance as % of entry
  outcome: "WIN" | "LOSS" | "BE" | "BIGWIN" | "BIGLOSS";
  rMultiple: number;
  leverage: number;
  strategyIdx: number;
  daysAgo: number;
  hour: number;
  timeframe: string;
  trend: string;
  emotionTag: string;
  confidence: number;
  mistakes?: string[];
  exitReason: string;
  thesis: string;
  lessons?: string;
  checkIns?: {
    phase: string;
    emotion: string;
    intensity: number;
    situation?: string;
    urge?: string;
    actionTaken?: string;
    note?: string;
    hoursAfterOpen: number;
  }[];
}

const SPECS: DemoSpec[] = [
  { symbol: "BTCUSDT", direction: "LONG", entry: 61200, stopDistPct: 1.4, outcome: "WIN", rMultiple: 2.1, leverage: 5, strategyIdx: 2, daysAgo: 44, hour: 9, timeframe: "1h", trend: "UPTREND", emotionTag: "CALM", confidence: 8, exitReason: "TP", thesis: "Daily uptrend intact, pulled back to 4h demand zone with bullish confirmation." },
  { symbol: "ETHUSDT", direction: "SHORT", entry: 3350, stopDistPct: 1.2, outcome: "LOSS", rMultiple: -1, leverage: 4, strategyIdx: 0, daysAgo: 42, hour: 14, timeframe: "15m", trend: "RANGE", emotionTag: "CONFIDENT", confidence: 6, exitReason: "SL", thesis: "Failed breakout at range high, expecting rotation to range low.", lessons: "Range was too tight for shorts — stop too easily reachable." },
  { symbol: "BTCUSDT", direction: "SHORT", entry: 62800, stopDistPct: 1.0, outcome: "WIN", rMultiple: 1.6, leverage: 5, strategyIdx: 1, daysAgo: 40, hour: 11, timeframe: "1h", trend: "DOWNTREND", emotionTag: "CALM", confidence: 7, exitReason: "TRAILING", thesis: "Liquidity sweep above equal highs then strong rejection." },
  { symbol: "SOLUSDT", direction: "LONG", entry: 142.5, stopDistPct: 2.5, outcome: "WIN", rMultiple: 1.4, leverage: 3, strategyIdx: 2, daysAgo: 37, hour: 16, timeframe: "4h", trend: "UPTREND", emotionTag: "HOPEFUL", confidence: 6, exitReason: "MANUAL", thesis: "Trend pullback to daily EMA, held on retest." },
  { symbol: "BTCUSDT", direction: "LONG", entry: 64500, stopDistPct: 1.1, outcome: "LOSS", rMultiple: -1, leverage: 5, strategyIdx: 0, daysAgo: 34, hour: 20, timeframe: "15m", trend: "VOLATILE", emotionTag: "FOMO", confidence: 5, mistakes: ["FOMO", "CHASED_ENTRY"], exitReason: "SL", thesis: "Broke above consolidation, chased the entry late.", lessons: "Chased after the move was extended. Wait for retest." },
  { symbol: "ETHUSDT", direction: "LONG", entry: 3180, stopDistPct: 1.5, outcome: "BIGWIN", rMultiple: 2.9, leverage: 5, strategyIdx: 1, daysAgo: 31, hour: 8, timeframe: "1h", trend: "UPTREND", emotionTag: "CALM", confidence: 9, exitReason: "TP", thesis: "Sweep of lows into 4h order block, full reversal pattern." },
  { symbol: "BTCUSDT", direction: "LONG", entry: 66800, stopDistPct: 0.9, outcome: "BE", rMultiple: 0.05, leverage: 5, strategyIdx: 2, daysAgo: 28, hour: 12, timeframe: "15m", trend: "RANGE", emotionTag: "ANXIOUS", confidence: 5, exitReason: "BREAKEVEN", thesis: "Continuation long but momentum was weak from the start." },
  { symbol: "SOLUSDT", direction: "SHORT", entry: 158, stopDistPct: 2.0, outcome: "LOSS", rMultiple: -1, leverage: 3, strategyIdx: 0, daysAgo: 25, hour: 15, timeframe: "1h", trend: "UPTREND", emotionTag: "GREEDY", confidence: 4, mistakes: ["IGNORED_PLAN"], exitReason: "SL", thesis: "Shorted strength against the trend — counter-trend attempt.", lessons: "Never short a strong uptrend just because it 'looks extended'." },
  { symbol: "BTCUSDT", direction: "SHORT", entry: 67200, stopDistPct: 1.3, outcome: "WIN", rMultiple: 1.8, leverage: 4, strategyIdx: 1, daysAgo: 22, hour: 10, timeframe: "1h", trend: "DOWNTREND", emotionTag: "CONFIDENT", confidence: 8, exitReason: "TP", thesis: "Lower highs on 4h, sweep of intraday highs with divergence." },
  { symbol: "ETHUSDT", direction: "SHORT", entry: 3420, stopDistPct: 1.1, outcome: "BIGLOSS", rMultiple: -1.6, leverage: 5, strategyIdx: 0, daysAgo: 19, hour: 21, timeframe: "15m", trend: "UPTREND", emotionTag: "ANGRY", confidence: 3, mistakes: ["REVENGE", "MOVED_SL"], exitReason: "SL", thesis: "Revenge short after previous loss — no real setup.", lessons: "Revenge trading cost me 1.6R. Hard stop after any loss." },
  { symbol: "BTCUSDT", direction: "LONG", entry: 65500, stopDistPct: 1.2, outcome: "WIN", rMultiple: 2.3, leverage: 5, strategyIdx: 2, daysAgo: 16, hour: 9, timeframe: "1h", trend: "UPTREND", emotionTag: "CALM", confidence: 8, exitReason: "TP", thesis: "Weekend sweep of lows, bullish divergence on 1h." },
  { symbol: "SOLUSDT", direction: "LONG", entry: 149, stopDistPct: 2.2, outcome: "WIN", rMultiple: 1.5, leverage: 3, strategyIdx: 2, daysAgo: 13, hour: 13, timeframe: "4h", trend: "UPTREND", emotionTag: "CONFIDENT", confidence: 7, exitReason: "TRAILING", thesis: "Breakout and hold above prior range, trend continuation." },
  { symbol: "ETHUSDT", direction: "LONG", entry: 3260, stopDistPct: 1.3, outcome: "LOSS", rMultiple: -1, leverage: 4, strategyIdx: 0, daysAgo: 10, hour: 18, timeframe: "15m", trend: "VOLATILE", emotionTag: "BORED", confidence: 4, mistakes: ["OVERTRADING", "NO_CONFIRMATION"], exitReason: "SL", thesis: "Took a marginal setup out of boredom during lunch chop.", lessons: "No setup, no trade. Boredom is expensive." },
  { symbol: "BTCUSDT", direction: "LONG", entry: 68100, stopDistPct: 1.0, outcome: "WIN", rMultiple: 2.0, leverage: 5, strategyIdx: 0, daysAgo: 7, hour: 14, timeframe: "1h", trend: "UPTREND", emotionTag: "CONFIDENT", confidence: 8, exitReason: "TP", thesis: "Clean breakout retest with volume expansion." },
  { symbol: "BTCUSDT", direction: "SHORT", entry: 70400, stopDistPct: 1.4, outcome: "WIN", rMultiple: 1.7, leverage: 4, strategyIdx: 1, daysAgo: 4, hour: 11, timeframe: "1h", trend: "DOWNTREND", emotionTag: "CALM", confidence: 9, exitReason: "TP", thesis: "Blow-off top + sweep, heavy divergence on 4h RSI." },
  { symbol: "ETHUSDT", direction: "LONG", entry: 3390, stopDistPct: 1.2, outcome: "LOSS", rMultiple: -1, leverage: 5, strategyIdx: 2, daysAgo: 2, hour: 16, timeframe: "1h", trend: "RANGE", emotionTag: "HOPEFUL", confidence: 6, mistakes: ["EARLY_EXIT"], exitReason: "SL", thesis: "Pullback long in range — mediocre location.", lessons: "Mid-range entries have poor R:R geometry." },
];

export async function seedDemoData() {
  const settings = await getSettings();
  const strategies = await db.strategy.findMany({ orderBy: { id: "asc" } });
  const feePct = settings?.defaultTakerFeePct ?? 0.055;
  const mmr = settings?.maintenanceMarginPct ?? 0.5;
  const riskPct = settings?.riskPerTradePct ?? 1;

  // Run sequentially so balance snapshots evolve realistically
  for (const spec of SPECS) {
    const balance = await getCurrentBalance();
    const riskAmount = balance * (riskPct / 100);
    const stopDistance = spec.entry * (spec.stopDistPct / 100);
    const stopLoss =
      spec.direction === "LONG" ? spec.entry - stopDistance : spec.entry + stopDistance;

    const calc = calculatePosition({
      balance,
      riskAmount,
      direction: spec.direction,
      entry: spec.entry,
      stopLoss,
      leverage: spec.leverage,
      feePct,
      maintenanceMarginPct: mmr,
    });

    const exitMove = stopDistance * spec.rMultiple;
    const exitPrice =
      spec.direction === "LONG" ? spec.entry + exitMove : spec.entry - exitMove;

    const openedAt = at(spec.daysAgo, spec.hour);
    const holdHours = spec.outcome === "BE" ? 2 + (spec.daysAgo % 3) : 4 + (spec.daysAgo % 14);
    const closedAt = new Date(openedAt.getTime() + holdHours * HOUR);

    const grossPnl =
      (spec.direction === "LONG" ? exitPrice - spec.entry : spec.entry - exitPrice) * calc.quantity;
    const netPnl = grossPnl - calc.estFees;

    const strategy = strategies[spec.strategyIdx % Math.max(1, strategies.length)];

    const trade = await db.trade.create({
      data: {
        exchange: "Bybit",
        symbol: spec.symbol,
        marketType: "FUTURES",
        direction: spec.direction,
        status: "CLOSED",
        strategyId: strategy?.id ?? null,
        timeframe: spec.timeframe,
        marketTrend: spec.trend,
        stopLoss,
        takeProfit1:
          spec.direction === "LONG" ? spec.entry + stopDistance * 2 : spec.entry - stopDistance * 2,
        plannedRR: 2,
        riskAmount,
        riskPct: riskPct,
        balanceAtOpen: balance,
        thesis: spec.thesis,
        invalidation:
          spec.direction === "LONG"
            ? "4h close below the demand zone"
            : "4h close above the supply zone",
        openedAt,
        entryPrice: spec.entry,
        quantity: calc.quantity,
        positionValue: calc.positionValue,
        leverage: spec.leverage,
        margin: calc.margin,
        marginMode: "ISOLATED",
        orderType: "LIMIT",
        liqPrice: calc.liquidationPrice,
        closedAt,
        avgExitPrice: exitPrice,
        exitReason: spec.exitReason,
        fees: calc.estFees,
        fundingFees: 0,
        grossPnl,
        netPnl,
        pnlPct: balance > 0 ? (netPnl / balance) * 100 : null,
        rMultiple: spec.rMultiple,
        followedPlan: !spec.mistakes?.length,
        setupQuality: spec.confidence >= 8 ? 5 : spec.confidence >= 6 ? 3 : 2,
        executionRating: spec.mistakes?.length ? 2 : 4,
        mistakes: spec.mistakes?.join(",") ?? null,
        lessons: spec.lessons ?? null,
        emotionBefore: spec.confidence,
        emotionBeforeTag: spec.emotionTag,
        emotionAfterTag: spec.rMultiple > 0 ? "CONFIDENT" : spec.mistakes?.includes("REVENGE") ? "ANGRY" : "REGRETFUL",
      },
    });

    void trade;
  }

  // --- Two open trades with a check-in timeline ---
  const balance = await getCurrentBalance();
  const riskAmount = balance * (riskPct / 100);

  const openSpecs = [
    {
      symbol: "BTCUSDT",
      direction: "LONG" as const,
      entry: 68900,
      stopDistPct: 1.1,
      leverage: 5,
      hoursAgo: 9,
      emotionTag: "CALM",
      confidence: 8,
      thesis: "HTF trend continuation, entry on retest of breakout level.",
      checkIns: [
        { phase: "DURING", emotion: "CALM", intensity: 3, situation: "IN_PROFIT", urge: "HOLD", actionTaken: "Holding, SL at breakeven", note: "Playing out as planned.", hoursAfterOpen: 4 },
      ],
    },
    {
      symbol: "SOLUSDT",
      direction: "SHORT" as const,
      entry: 162,
      stopDistPct: 2.0,
      leverage: 3,
      hoursAgo: 20,
      emotionTag: "ANXIOUS",
      confidence: 5,
      thesis: "Failed breakout above range high, expecting rotation lower.",
      checkIns: [
        { phase: "DURING", emotion: "ANXIOUS", intensity: 7, situation: "PRICE_NEAR_SL", urge: "MOVE_SL", actionTaken: "Did nothing — left SL alone", note: "Price is close to SL but structure not broken yet.", hoursAfterOpen: 12 },
      ],
    },
  ];

  for (const spec of openSpecs) {
    const stopDistance = spec.entry * (spec.stopDistPct / 100);
    const stopLoss =
      spec.direction === "LONG" ? spec.entry - stopDistance : spec.entry + stopDistance;
    const calc = calculatePosition({
      balance,
      riskAmount,
      direction: spec.direction,
      entry: spec.entry,
      stopLoss,
      leverage: spec.leverage,
      feePct,
      maintenanceMarginPct: mmr,
    });
    const openedAt = new Date(Date.now() - spec.hoursAgo * HOUR);
    const trade = await db.trade.create({
      data: {
        exchange: "Bybit",
        symbol: spec.symbol,
        marketType: "FUTURES",
        direction: spec.direction,
        status: "OPEN",
        strategyId: strategies[1 % Math.max(1, strategies.length)]?.id ?? null,
        timeframe: "1h",
        marketTrend: spec.direction === "LONG" ? "UPTREND" : "RANGE",
        stopLoss,
        takeProfit1:
          spec.direction === "LONG" ? spec.entry + stopDistance * 2 : spec.entry - stopDistance * 2,
        plannedRR: 2,
        riskAmount,
        riskPct: riskPct,
        balanceAtOpen: balance,
        thesis: spec.thesis,
        invalidation: spec.direction === "LONG" ? "Close below breakout level" : "Close above range high",
        openedAt,
        entryPrice: spec.entry,
        quantity: calc.quantity,
        positionValue: calc.positionValue,
        leverage: spec.leverage,
        margin: calc.margin,
        marginMode: "ISOLATED",
        orderType: "LIMIT",
        liqPrice: calc.liquidationPrice,
        emotionBefore: spec.confidence,
        emotionBeforeTag: spec.emotionTag,
      },
    });
    for (const ci of spec.checkIns) {
      await db.checkIn.create({
        data: {
          tradeId: trade.id,
          createdAt: new Date(openedAt.getTime() + ci.hoursAfterOpen * HOUR),
          phase: ci.phase,
          emotion: ci.emotion,
          intensity: ci.intensity,
          situation: ci.situation,
          urge: ci.urge,
          actionTaken: ci.actionTaken,
          note: ci.note,
          priceAtTime: null,
        },
      });
    }
  }

  // --- Daily logs (last 5 days) ---
  const logs = [
    { daysAgo: 1, sleepHours: 7.5, mood: 8, stress: 3, focus: 8, planForDay: "Only A+ setups on BTC/ETH. Max 2 trades.", reviewOfDay: "Followed the plan, one clean trend pullback.", followedRules: true },
    { daysAgo: 2, sleepHours: 6, mood: 6, stress: 6, focus: 5, planForDay: "Wait for NY open, range fade only.", reviewOfDay: "Took a mid-range long out of boredom. -1R.", followedRules: false },
    { daysAgo: 3, sleepHours: 8, mood: 7, stress: 4, focus: 7, planForDay: "No trades before CPI.", reviewOfDay: "Sat out the news spike, good patience.", followedRules: true },
    { daysAgo: 4, sleepHours: 7, mood: 8, stress: 3, focus: 9, planForDay: "Short only if sweep + rejection.", reviewOfDay: "Textbook sweep short, +1.7R.", followedRules: true },
    { daysAgo: 5, sleepHours: 5.5, mood: 5, stress: 7, focus: 4, planForDay: "Rest day — no trading.", reviewOfDay: "Watched but did not trade.", followedRules: true },
  ];
  for (const l of logs) {
    const date = at(l.daysAgo, 0, 1);
    await db.dailyLog.create({
      data: {
        date,
        sleepHours: l.sleepHours,
        mood: l.mood,
        stress: l.stress,
        focus: l.focus,
        planForDay: l.planForDay,
        reviewOfDay: l.reviewOfDay,
        followedRules: l.followedRules,
      },
    });
  }

  // --- One weekly review ---
  const periodEnd = new Date();
  const periodStart = new Date(periodEnd.getTime() - 7 * DAY);
  await db.review.create({
    data: {
      type: "WEEKLY",
      periodStart,
      periodEnd,
      wentWell: "Sweep-based entries performed well. Kept risk at 1% all week.",
      wentBadly: "One revenge short cost 1.6R. Boredom trade mid-range.",
      patterns: "Losses cluster when sleep < 6h. Counter-trend trades are -EV for me.",
      actionPlan: "Hard rule: max 1 loss per day, then close the platform. Trade with HTF trend only.",
    },
  });
}
