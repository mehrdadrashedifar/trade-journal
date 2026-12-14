"use server";

import { db } from "@/lib/db";
import { getSettings } from "@/lib/journal";
import {
  riskSettingsSchema,
  strategySchema,
  tagSchema,
  cashFlowSchema,
  dailyLogSchema,
  reviewSchema,
} from "@/lib/validators";

function err(e: unknown) {
  return e instanceof Error ? e.message : "Operation failed";
}

// ---------- Risk settings ----------
export async function saveRiskSettings(raw: unknown): Promise<{ ok: boolean; error?: string }> {
  try {
    const data = riskSettingsSchema.parse(raw);
    await getSettings(); // ensure row exists
    await db.riskSettings.update({ where: { id: 1 }, data });
    return { ok: true };
  } catch (e) {
    return { ok: false, error: err(e) };
  }
}

/**
 * Adjust the starting balance so the *derived* current balance equals `targetBalance`.
 * Used by the "Set balance" dialog — it shifts startingBalance by the difference
 * between the target and the current derived balance, leaving the PnL curve intact.
 */
export async function setBalance(targetBalance: number): Promise<{ ok: boolean; error?: string; adjustedBy?: number }> {
  try {
    if (!Number.isFinite(targetBalance) || targetBalance <= 0) {
      return { ok: false, error: "Balance must be a positive number" };
    }
    const { getCurrentBalance } = await import("@/lib/journal");
    const current = await getCurrentBalance();
    const delta = targetBalance - current;
    if (delta === 0) return { ok: true, adjustedBy: 0 };
    const settings = await getSettings();
    await db.riskSettings.update({
      where: { id: 1 },
      data: { startingBalance: (settings?.startingBalance ?? 0) + delta },
    });
    return { ok: true, adjustedBy: delta };
  } catch (e) {
    return { ok: false, error: err(e) };
  }
}

// ---------- Strategies ----------
export async function createStrategy(raw: unknown): Promise<{ ok: boolean; error?: string }> {
  try {
    const data = strategySchema.parse(raw);
    await db.strategy.create({ data });
    return { ok: true };
  } catch (e) {
    return { ok: false, error: err(e) };
  }
}

export async function updateStrategy(
  id: number,
  raw: unknown
): Promise<{ ok: boolean; error?: string }> {
  try {
    const data = strategySchema.parse(raw);
    await db.strategy.update({ where: { id }, data });
    return { ok: true };
  } catch (e) {
    return { ok: false, error: err(e) };
  }
}

export async function deleteStrategy(id: number): Promise<{ ok: boolean; error?: string }> {
  try {
    // Detach trades first (strategyId is nullable)
    await db.trade.updateMany({ where: { strategyId: id }, data: { strategyId: null } });
    await db.strategy.delete({ where: { id } });
    return { ok: true };
  } catch (e) {
    return { ok: false, error: err(e) };
  }
}

// ---------- Tags ----------
export async function createTag(raw: unknown): Promise<{ ok: boolean; error?: string }> {
  try {
    const data = tagSchema.parse(raw);
    await db.tag.create({ data });
    return { ok: true };
  } catch (e) {
    return { ok: false, error: err(e) };
  }
}

export async function deleteTag(id: number): Promise<{ ok: boolean; error?: string }> {
  try {
    await db.tag.delete({ where: { id } });
    return { ok: true };
  } catch (e) {
    return { ok: false, error: err(e) };
  }
}

// ---------- Cash flows ----------
export async function addCashFlow(raw: unknown): Promise<{ ok: boolean; error?: string }> {
  try {
    const data = cashFlowSchema.parse(raw);
    await db.cashFlow.create({ data });
    return { ok: true };
  } catch (e) {
    return { ok: false, error: err(e) };
  }
}

export async function deleteCashFlow(id: number): Promise<{ ok: boolean }> {
  await db.cashFlow.delete({ where: { id } });
  return { ok: true };
}

// ---------- Daily log ----------
export async function saveDailyLog(raw: unknown): Promise<{ ok: boolean; error?: string }> {
  try {
    const data = dailyLogSchema.parse(raw);
    const date = new Date(`${data.date}T00:00:00`);
    const existing = await db.dailyLog.findUnique({ where: { date } });
    const payload = {
      sleepHours: data.sleepHours ?? null,
      mood: data.mood ?? null,
      stress: data.stress ?? null,
      focus: data.focus ?? null,
      planForDay: data.planForDay ?? null,
      reviewOfDay: data.reviewOfDay ?? null,
      followedRules: data.followedRules ?? null,
    };
    if (existing) {
      await db.dailyLog.update({ where: { id: existing.id }, data: payload });
    } else {
      await db.dailyLog.create({ data: { date, ...payload } });
    }
    return { ok: true };
  } catch (e) {
    return { ok: false, error: err(e) };
  }
}

// ---------- Periodic reviews ----------
export async function saveReview(raw: unknown): Promise<{ ok: boolean; error?: string }> {
  try {
    const data = reviewSchema.parse(raw);
    await db.review.create({
      data: {
        type: data.type,
        periodStart: new Date(data.periodStart),
        periodEnd: new Date(data.periodEnd),
        wentWell: data.wentWell ?? null,
        wentBadly: data.wentBadly ?? null,
        patterns: data.patterns ?? null,
        actionPlan: data.actionPlan ?? null,
      },
    });
    return { ok: true };
  } catch (e) {
    return { ok: false, error: err(e) };
  }
}

export async function deleteReview(id: number): Promise<{ ok: boolean }> {
  await db.review.delete({ where: { id } });
  return { ok: true };
}

// ---------- Demo data / cleanup ----------
export async function loadDemoData(): Promise<{ ok: boolean; error?: string }> {
  try {
    const count = await db.trade.count();
    if (count > 0) {
      return { ok: false, error: "Trades already exist — demo data can only be loaded into an empty journal." };
    }
    const { seedDemoData } = await import("@/lib/demo");
    await seedDemoData();
    return { ok: true };
  } catch (e) {
    return { ok: false, error: err(e) };
  }
}

export async function clearAllTrades(): Promise<{ ok: boolean; error?: string }> {
  try {
    await db.trade.deleteMany({});
    return { ok: true };
  } catch (e) {
    return { ok: false, error: err(e) };
  }
}
