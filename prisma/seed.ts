/**
 * Seeds the reference data the app needs to be usable:
 *   * `RiskSettings` — the single money-management settings row
 *   * `Strategy`    — starting setups, each with a pre-trade checklist
 *   * `Mistake`    — the mistake vocabulary from the spec (§7.2)
 *   * `Tag`         — a handful of starter tags
 *
 * The seed is **idempotent**: every record is created only when it is
 * missing, so re-running it never overwrites edits you made in the app.
 *
 * It deliberately does *not* create `CashFlow` or `Trade` rows. A fake
 * deposit would silently inflate `currentBalance`, and sample trades would
 * pollute your real performance analytics.
 */
import { createPrismaClient } from "../src/lib/prisma-client";
import {
  MISTAKE_EMOJI,
  MISTAKE_LABELS,
  MISTAKES,
} from "../src/lib/constants";

const prisma = createPrismaClient();

const DEFAULT_TIMEZONE =
  Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";

const STRATEGIES = [
  {
    name: "Breakout",
    description:
      "Trade a break of a consolidation range with expanding volume.",
    rules: [
      "Price has closed above the range high on the 15m",
      "Volume is above the 20-period average",
      "Stop is below the broken structure",
      "Higher timeframe is not against the trade",
    ].join("\n"),
  },
  {
    name: "Liquidity sweep",
    description:
      "Fade the stop hunt once price reclaims the swept level.",
    rules: [
      "An obvious equal high or low has been swept",
      "Price reclaimed the level within a few candles",
      "Stop is beyond the swept extreme",
      "No major news in the next hour",
    ].join("\n"),
  },
  {
    name: "Trend pullback",
    description:
      "Enter a pullback inside an established trend at a value area.",
    rules: [
      "Trend is confirmed on the 1h or 4h",
      "Pullback touched a value area or the 50% of the impulse",
      "Rejection candle is visible",
      "Stop is beyond the pullback low or high",
    ].join("\n"),
  },
];

const TAGS = [
  "News",
  "High volume",
  "Trend day",
  "Counter-trend",
  "London session",
  "New York session",
];

/**
 * Creates `data` only when no row matches `where`.
 *
 * Mirrors `upsert` with an empty `update`, but works on every connector and
 * makes the "never overwrite" intent explicit.
 */
async function createIfMissing(
  exists: () => Promise<unknown>,
  create: () => Promise<unknown>,
): Promise<void> {
  if (await exists()) return;
  await create();
}

async function main() {
  // --- Money management settings -----------------------------------------
  await createIfMissing(
    () => prisma.riskSettings.findUnique({ where: { id: 1 } }),
    () =>
      prisma.riskSettings.create({
        data: {
          id: 1,
          startingBalance: 1000,
          currency: "USDT",
          timezone: DEFAULT_TIMEZONE,
          riskPerTradePct: 1,
          maxDailyLossPct: 3,
          maxWeeklyLossPct: 6,
          maxOpenRiskPct: 3,
          maxOpenTrades: 3,
          maxLeverage: 10,
          defaultTakerFeePct: 0.055,
          defaultMakerFeePct: 0.02,
          maintenanceMarginPct: 0.5,
          minRR: 1.5,
          maxConsecLosses: 3,
        },
      }),
  );

  // --- Strategies ---------------------------------------------------------
  for (const strategy of STRATEGIES) {
    await createIfMissing(
      () => prisma.strategy.findUnique({ where: { name: strategy.name } }),
      () => prisma.strategy.create({ data: strategy }),
    );
  }

  // --- Mistakes -----------------------------------------------------------
  for (const code of MISTAKES) {
    await createIfMissing(
      () => prisma.mistake.findUnique({ where: { code } }),
      () =>
        prisma.mistake.create({
          data: {
            code,
            label: MISTAKE_LABELS[code],
            emoji: MISTAKE_EMOJI[code],
          },
        }),
    );
  }

  // --- Tags ---------------------------------------------------------------
  for (const name of TAGS) {
    await createIfMissing(
      () => prisma.tag.findUnique({ where: { name } }),
      () => prisma.tag.create({ data: { name } }),
    );
  }
}

main()
  .then(async () => {
    const [settings, strategies, mistakes, tags] = await Promise.all([
      prisma.riskSettings.count(),
      prisma.strategy.count(),
      prisma.mistake.count(),
      prisma.tag.count(),
    ]);
    console.log(
      `Seeded: riskSettings=${settings} strategies=${strategies} mistakes=${mistakes} tags=${tags}`,
    );
    await prisma.$disconnect();
  })
  .catch(async (error) => {
    console.error("Seed failed:", error);
    await prisma.$disconnect();
    process.exit(1);
  });
