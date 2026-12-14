# Crypto Trade Journal

A local-first, single-user crypto trading journal with complete trade records,
emotion/situation tracking, a money-management position-size calculator and
performance analytics.

Your data stays on your machine: the app talks to a local SQLite file, and there
is no account, no telemetry and no external API.

> Built from the specification in [`docs/crypto-trade-journal-nextjs.md`](docs/crypto-trade-journal-nextjs.md).

---

## Stack

| Layer | Choice |
|---|---|
| Framework | Next.js 16 (App Router) + TypeScript, Cache Components enabled |
| Styling | Tailwind CSS v4 + shadcn/ui |
| Database | SQLite via Prisma 7 (Rust-free client, `better-sqlite3` adapter) |
| Forms | React Hook Form + Zod 4 |
| Tables | TanStack Table v9 |
| Charts | Recharts (via shadcn `chart`) |
| Dates | date-fns + date-fns-tz |
| Tests | Vitest 5 |

## Requirements

- **Node.js 22 or newer** (24 recommended) — Prisma 7 and Vitest 5 require it
- npm 11+ (npm 12 blocks install scripts by default; the `allowScripts` block
  in `package.json` already approves the native/postinstall scripts this repo
  needs)

## Setup

```bash
npm install                 # installs deps, builds the native SQLite binding, generates the Prisma client
cp .env.example .env        # then edit DATABASE_URL if you want a different file
npm run db:migrate          # create/apply the SQLite schema
npm run db:seed             # optional: default risk settings, strategies, mistakes, tags
npm run dev                 # http://localhost:3000
```

`npm install` runs `prisma generate` automatically via `postinstall`.

### What the seed writes

| Table | Rows | Notes |
|---|---|---|
| `RiskSettings` | 1 | 1,000 USDT starting balance, 1% risk per trade, 3%/6% daily/weekly loss limits, 10x max leverage, 0.055%/0.02% taker/maker fees, 1.5 min R:R. Timezone is detected from the machine. |
| `Strategy` | 3 | Breakout, Liquidity sweep, Trend pullback — each carries a 4-item pre-trade checklist in its `rules` field (one rule per line) |
| `Mistake` | 11 | The full mistake vocabulary with labels and emoji |
| `Tag` | 6 | News, High volume, Trend day, Counter-trend, London session, New York session |

The seed is **idempotent** — it only creates missing rows, so re-running it
never overwrites edits you made in the app. It deliberately creates **no
`CashFlow` and no `Trade` rows**: a fake deposit would inflate
`currentBalance`, and sample trades would pollute your real analytics. Add
deposits and withdrawals from Settings instead.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Dev server (Turbopack) |
| `npm run build` | Production build |
| `npm start` | Serve the production build |
| `npm run lint` | ESLint (flat config) |
| `npm run typecheck` | `tsc --noEmit` |
| `npm test` | Vitest, single run |
| `npm run test:watch` | Vitest in watch mode |
| `npm run test:coverage` | Vitest with V8 coverage |
| `npm run db:migrate` | Create/apply a migration |
| `npm run db:generate` | Regenerate the Prisma client |
| `npm run db:seed` | Run the seed script |
| `npm run db:studio` | Browse the database in Prisma Studio |
| `npx next typegen` | Regenerate route types (`PageProps`, `LayoutProps`) |

## Architecture notes

### Cache Components and the `live()` helper

`next.config.ts` enables `cacheComponents` and `partialPrefetching`. This app
uses a **Suspense-first** model:

- **Request-time data (the default).** Every database read goes through
  `live()` in `src/lib/queries/live.ts`. It calls `await io()` before the query,
  which keeps the read out of the static shell.
- **Why this matters.** `better-sqlite3` is a *synchronous* driver, so Next.js
  cannot detect it as an async data source. A bare
  `await prisma.trade.findMany()` would resolve during prerender and be baked
  into the static shell — serving stale data forever. `io()` prevents that.
- **Static shell.** Page chrome (sidebar, headings) still prerenders, so
  navigation stays instant while the data streams in.
- **Cached reference data.** If you need caching, call `prisma` directly inside
  a `"use cache"` scope and invalidate with `updateTag(...)`.

Every page that reads the database wraps the read in a `<Suspense>` boundary.
`next build` fails loudly if uncached data escapes one.

### Mutations

Server actions live in `src/actions`. They validate with Zod, then call
`revalidatePath(...)` so the route re-renders in the same roundtrip.

### Money

Amounts are stored as `Float`. SQLite's `DECIMAL` has NUMERIC affinity, so
Prisma's `Decimal` would be silently converted to a float anyway. All money
math lives in `src/lib/calc.ts` and is rounded at the boundary.

### Domain logic

Everything in `src/lib` is pure — no database, no framework, no clock — so it
can be called from the server, the client and the tests alike.

| Module | What it does |
|---|---|
| `lib/constants.ts` | The domain vocabulary: directions, statuses, emotions, situations, urges, mistakes, plus their labels and emoji |
| `lib/calc.ts` | Position sizing (fee-inclusive), R multiples, liquidation and break-even estimates, rounding |
| `lib/balance.ts` | Current balance, daily/weekly loss limits, open risk, losing streaks, trade locks |
| `lib/stats.ts` | Win rate, profit factor, expectancy, max drawdown, equity curve, performance groupings, R histogram |
| `lib/format.ts` | Money / R / percentage / price / duration formatting, and the PnL colour tone |

Two conventions worth knowing:

- `netPnl = grossPnl − fees + fundingFees`, where **positive** `fundingFees`
  means funding was *received*.
- `expectancy = winRate × avgWin + (1 − winRate) × avgLoss`, with `avgLoss`
  stored as a negative number.

Day and week boundaries are computed in the timezone stored in `RiskSettings`,
so a "daily loss limit" means the same thing regardless of where the server
runs.

## Backup

The database is a single file at `prisma/dev.db`. Copy it to back up:

```bash
# or use the in-app backup button once Settings ships
Copy-Item prisma/dev.db "backup-$(Get-Date -Format yyyyMMdd).db"
```

`prisma/dev.db` is gitignored. The in-app **Database backup** button (Settings →
Backup) streams the file as a download.

## Disclaimer

This app is a journaling and planning tool. Liquidation prices and fee
calculations are **estimates** — always verify with your exchange's own
calculator before placing an order. This is not financial advice.
