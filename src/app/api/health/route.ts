import { connection } from "next/server";

import { prisma } from "@/lib/prisma";

/**
 * Health check: verifies the app can reach the local SQLite database.
 *
 * `connection()` keeps the handler at request time so the check always
 * reflects the live database instead of a prerendered snapshot.
 */
export async function GET() {
  await connection();

  try {
    const tradeCount = await prisma.trade.count();
    const settings = await prisma.riskSettings.findUnique({ where: { id: 1 } });

    return Response.json({
      ok: true,
      database: "connected",
      tradeCount,
      configured: settings !== null,
      currency: settings?.currency ?? null,
    });
  } catch (error) {
    return Response.json(
      {
        ok: false,
        database: "unreachable",
        error: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 503 },
    );
  }
}
