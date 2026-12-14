"use server";

import { db } from "@/lib/db";
import { checkInSchema } from "@/lib/validators";

export async function addCheckIn(raw: unknown): Promise<{ ok: boolean; error?: string }> {
  try {
    const data = checkInSchema.parse(raw);
    await db.checkIn.create({ data });
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Invalid check-in" };
  }
}

export async function deleteCheckIn(id: number): Promise<{ ok: boolean }> {
  await db.checkIn.delete({ where: { id } });
  return { ok: true };
}
