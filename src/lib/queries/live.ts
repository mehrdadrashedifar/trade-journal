import "server-only";

import { io } from "next/cache";

import { prisma } from "@/lib/prisma";

/**
 * Runs a database read outside of the static shell.
 *
 * `better-sqlite3` is a *synchronous* driver. Next.js cannot detect it as an
 * async data source, so a bare `await prisma.trade.findMany()` would resolve
 * during prerender and be baked into the static shell — serving stale data
 * forever. `io()` suspends during prerendering, which keeps the read at
 * request time and guarantees the value is always fresh.
 *
 * Every read in `src/lib/queries` must go through this helper. To opt into
 * caching, call `prisma` directly inside a `"use cache"` scope instead.
 *
 * @example
 * ```ts
 * export const listTrades = () =>
 *   live((db) => db.trade.findMany({ orderBy: { openedAt: "desc" } }));
 * ```
 */
export async function live<T>(fn: (db: typeof prisma) => Promise<T>): Promise<T> {
  await io();
  return fn(prisma);
}
