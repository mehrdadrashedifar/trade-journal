# Crypto Trade Journal — Next.js Build Guide

A personal, single-user crypto trading journal with **complete trade records**, **emotion/situation tracking during a position**, a **money-management position-size calculator**, and **performance analytics**.

> Use this file as a full specification. You can follow it step by step yourself, or hand it to an AI coding assistant (Claude Code, Cursor, etc.) and say: *"Build this app phase by phase, following the spec."*

---

## 1. Goals

| Goal | Description |
|---|---|
| Complete journal | Every trade has all the data needed for later review (entry, exit, SL/TP, fees, reasoning, screenshots, result in $ and R). |
| Emotion & situation tracking | Log how you feel and what is happening **before, during, and after** each position (timeline of check-ins). |
| Money management | Set risk rules once; the app calculates position size, margin, liquidation estimate, and R:R before you enter. |
| Analytics | Equity curve, win rate, expectancy, drawdown, performance by strategy / emotion / mistake / time. |
| Discipline | Pre-trade checklist, daily loss limit warning, rule-violation tracking. |
| Ownership | Local-first, your data stays on your machine, CSV/JSON export + backup. |

---

## 2. Tech Stack

| Layer | Choice | Why |
|---|---|---|
| Framework | **Next.js 15 (App Router) + TypeScript** | Server components, server actions, single codebase |
| Styling | **Tailwind CSS + shadcn/ui** | Fast, clean UI components |
| Database | **SQLite via Prisma** (local) | Zero setup. Can switch to PostgreSQL (Neon/Supabase) later by changing the provider |
| Forms | **React Hook Form + Zod** | Validation shared between client & server |
| Tables | **TanStack Table** | Sorting, filtering, pagination |
| Charts | **Recharts** | Equity curve, bar/pie charts |
| Dates | **date-fns** | Date handling |
| Auth (optional) | **Auth.js (NextAuth)** with a single password | Only needed if you deploy online |
| Image upload | Local `/public/uploads` (or UploadThing / S3 when deployed) | Chart screenshots |
| Testing | **Vitest** | Unit tests for calculators |

---

## 3. Setup

```bash
# 1. Create the app
npx create-next-app@latest crypto-journal --typescript --tailwind --eslint --app --src-dir --import-alias "@/*"
cd crypto-journal

# 2. Dependencies
npm i prisma @prisma/client zod react-hook-form @hookform/resolvers \
      @tanstack/react-table recharts date-fns clsx lucide-react papaparse
npm i -D vitest @types/papaparse tsx

# 3. shadcn/ui
npx shadcn@latest init
npx shadcn@latest add button input label select textarea card tabs dialog \
      badge table form checkbox slider switch toast separator dropdown-menu popover calendar

# 4. Prisma + SQLite
npx prisma init --datasource-provider sqlite
```

`.env`
```env
DATABASE_URL="file:./dev.db"
```

After writing the schema (section 5):
```bash
npx prisma migrate dev --name init
npx prisma generate
```

---

## 4. Project Structure

```
src/
├─ app/
│  ├─ layout.tsx
│  ├─ page.tsx                      # Dashboard
│  ├─ trades/
│  │  ├─ page.tsx                   # Trade list (filters, search)
│  │  ├─ new/page.tsx               # New trade form
│  │  └─ [id]/
│  │     ├─ page.tsx                # Trade detail + emotion timeline
│  │     └─ edit/page.tsx
│  ├─ calculator/page.tsx           # Position size calculator
│  ├─ analytics/page.tsx            # Charts & stats
│  ├─ review/page.tsx               # Weekly / monthly review notes
│  ├─ risk/page.tsx                 # Money management settings
│  ├─ settings/page.tsx             # Strategies, tags, emotions, export/import
│  └─ api/
│     ├─ export/route.ts            # CSV / JSON export
│     └─ upload/route.ts            # Screenshot upload
├─ components/
│  ├─ ui/                           # shadcn components
│  ├─ trade-form.tsx
│  ├─ checkin-form.tsx              # Emotion / situation check-in
│  ├─ checkin-timeline.tsx
│  ├─ position-calculator.tsx
│  ├─ equity-chart.tsx
│  ├─ stats-cards.tsx
│  └─ pre-trade-checklist.tsx
├─ lib/
│  ├─ prisma.ts
│  ├─ calc.ts                       # Money-management & PnL formulas
│  ├─ stats.ts                      # Analytics functions
│  ├─ validators.ts                 # Zod schemas
│  └─ constants.ts                  # Emotions, mistakes, timeframes, etc.
├─ actions/
│  ├─ trade-actions.ts              # Server actions (create/update/close/delete)
│  ├─ checkin-actions.ts
│  └─ settings-actions.ts
└─ tests/
   └─ calc.test.ts
prisma/
└─ schema.prisma
```

`src/lib/prisma.ts`
```ts
import { PrismaClient } from "@prisma/client";
const g = globalThis as unknown as { prisma?: PrismaClient };
export const prisma = g.prisma ?? new PrismaClient();
if (process.env.NODE_ENV !== "production") g.prisma = prisma;
```

---

## 5. Data Model (`prisma/schema.prisma`)

> SQLite has no native enums/arrays, so enums are stored as `String` and tags as a relation. If you move to PostgreSQL, you can switch these to real enums.

```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "sqlite"
  url      = env("DATABASE_URL")
}

// ---------- Money management settings (single row) ----------
model RiskSettings {
  id                 Int     @id @default(1)
  startingBalance    Float   @default(1000)
  currency           String  @default("USDT")
  riskPerTradePct    Float   @default(1)      // % of balance risked per trade
  maxDailyLossPct    Float   @default(3)      // stop trading after this daily loss
  maxWeeklyLossPct   Float   @default(6)
  maxOpenRiskPct     Float   @default(3)      // total risk of all open trades
  maxOpenTrades      Int     @default(3)
  maxLeverage        Float   @default(10)
  defaultTakerFeePct Float   @default(0.055)  // adjust to your exchange
  defaultMakerFeePct Float   @default(0.02)
  minRR              Float   @default(1.5)    // minimum reward:risk allowed
  maxConsecLosses    Int     @default(3)      // pause after N losses in a row
}

// ---------- Balance changes (deposit / withdrawal) ----------
model CashFlow {
  id        Int      @id @default(autoincrement())
  type      String   // "DEPOSIT" | "WITHDRAWAL"
  amount    Float
  note      String?
  createdAt DateTime @default(now())
}

// ---------- Strategy / Setup ----------
model Strategy {
  id          Int     @id @default(autoincrement())
  name        String  @unique         // e.g. "Breakout", "Liquidity sweep", "Trend pullback"
  description String?
  rules       String?                 // your entry rules (used for checklist)
  trades      Trade[]
}

// ---------- Tags ----------
model Tag {
  id     Int          @id @default(autoincrement())
  name   String       @unique
  trades TradeTag[]
}

model TradeTag {
  tradeId Int
  tagId   Int
  trade   Trade @relation(fields: [tradeId], references: [id], onDelete: Cascade)
  tag     Tag   @relation(fields: [tagId], references: [id], onDelete: Cascade)
  @@id([tradeId, tagId])
}

// ---------- Trade ----------
model Trade {
  id            Int       @id @default(autoincrement())

  // --- Identification ---
  exchange      String    @default("Bybit")
  symbol        String                       // BTCUSDT
  marketType    String    @default("FUTURES")// SPOT | FUTURES
  direction     String                       // LONG | SHORT
  status        String    @default("OPEN")   // PLANNED | OPEN | CLOSED | CANCELLED
  strategyId    Int?
  strategy      Strategy? @relation(fields: [strategyId], references: [id])
  timeframe     String?                      // 5m, 15m, 1h, 4h, 1D
  marketTrend   String?                      // UPTREND | DOWNTREND | RANGE | VOLATILE

  // --- Plan (before entry) ---
  plannedEntry  Float?
  stopLoss      Float
  takeProfit1   Float?
  takeProfit2   Float?
  takeProfit3   Float?
  plannedRR     Float?                       // auto-calculated
  riskAmount    Float                        // $ risked at stop (initial risk, = 1R)
  riskPct       Float?                       // % of balance at open time
  balanceAtOpen Float?                       // snapshot of balance when opened
  thesis        String?                      // WHY this trade (the reasoning)
  invalidation  String?                      // what proves the idea wrong

  // --- Execution ---
  openedAt      DateTime  @default(now())
  entryPrice    Float
  quantity      Float                        // size in coin (e.g. 0.05 BTC)
  positionValue Float                        // notional = qty * entry
  leverage      Float     @default(1)
  margin        Float?                       // positionValue / leverage
  marginMode    String?                      // ISOLATED | CROSS
  orderType     String?                      // MARKET | LIMIT
  liqPrice      Float?

  // --- Exit ---
  closedAt      DateTime?
  avgExitPrice  Float?
  exitReason    String?                      // TP | SL | MANUAL | BREAKEVEN | TRAILING | TIMEOUT
  fees          Float     @default(0)        // total fees paid (entry + exit)
  fundingFees   Float     @default(0)        // funding paid(-) / received(+)
  grossPnl      Float?
  netPnl        Float?                       // gross - fees + funding
  rMultiple     Float?                       // netPnl / riskAmount
  pnlPct        Float?                       // netPnl / balanceAtOpen
  maxFavorable  Float?                       // MFE price reached (optional)
  maxAdverse    Float?                       // MAE price reached (optional)

  // --- Review (after close) ---
  followedPlan  Boolean?
  setupQuality  Int?                         // 1-5 rating (A+ setup = 5)
  executionRating Int?                       // 1-5 how well you executed
  mistakes      String?                      // comma list: "FOMO,MOVED_SL,EARLY_EXIT,OVERSIZED,REVENGE"
  lessons       String?
  notes         String?
  screenshotBefore String?                   // path / URL
  screenshotAfter  String?

  // --- Emotion snapshots (quick fields; detailed timeline is in CheckIn) ---
  emotionBefore Int?                         // 1-10 confidence before entry
  emotionBeforeTag String?                   // CALM, FOMO, FEAR, GREEDY, ...
  emotionAfterTag  String?

  checkIns      CheckIn[]
  tags          TradeTag[]
  createdAt     DateTime  @default(now())
  updatedAt     DateTime  @updatedAt

  @@index([symbol])
  @@index([status])
  @@index([openedAt])
}

// ---------- Emotion / situation check-in (timeline while position is open) ----------
model CheckIn {
  id          Int      @id @default(autoincrement())
  tradeId     Int
  trade       Trade    @relation(fields: [tradeId], references: [id], onDelete: Cascade)
  createdAt   DateTime @default(now())

  phase       String   // BEFORE | DURING | AFTER
  emotion     String   // CALM, CONFIDENT, ANXIOUS, FOMO, GREEDY, FEAR, ANGRY, BORED, EUPHORIC, HOPEFUL, REGRET...
  intensity   Int      // 1-10
  priceAtTime Float?   // current price when you wrote this
  unrealizedPnl Float? // optional
  situation   String?  // what is happening: "BTC pumped 3%", "news: CPI", "SL close", "price in profit"
  urge        String?  // what you feel like doing: "MOVE_SL", "CLOSE_EARLY", "ADD_SIZE", "HOLD", "NONE"
  actionTaken String?  // what you actually did
  note        String?
  physical    String?  // optional: "tired", "stressed", "slept badly"
}

// ---------- Daily log (mood + discipline) ----------
model DailyLog {
  id           Int      @id @default(autoincrement())
  date         DateTime @unique
  sleepHours   Float?
  mood         Int?     // 1-10 before trading
  stress       Int?     // 1-10
  focus        Int?     // 1-10
  planForDay   String?
  reviewOfDay  String?
  followedRules Boolean?
}

// ---------- Periodic review ----------
model Review {
  id        Int      @id @default(autoincrement())
  type      String   // WEEKLY | MONTHLY
  periodStart DateTime
  periodEnd   DateTime
  wentWell    String?
  wentBadly   String?
  patterns    String?  // repeated mistakes
  actionPlan  String?
  createdAt   DateTime @default(now())
}
```

---

## 6. Fields Needed for a Complete Journal

### 6.1 Required when opening a trade
| Field | Notes |
|---|---|
| Symbol | BTCUSDT, ETHUSDT, … (autocomplete from past trades) |
| Direction | LONG / SHORT |
| Market type | SPOT / FUTURES |
| Entry price | Actual fill |
| Stop loss | **Mandatory** — app refuses trades without SL |
| Risk amount ($) | Auto-filled from calculator |
| Quantity / position value | Auto-filled from calculator |
| Leverage | Futures only |
| Opened at | Default now |
| Strategy / setup | Select from your list |

### 6.2 Strongly recommended (the "complete journal")
| Group | Fields |
|---|---|
| Plan | Take profits (TP1–TP3), planned R:R, thesis (why), invalidation (what proves you wrong), timeframe, market trend |
| Context | Exchange, order type, margin mode, liquidation price, tags |
| Evidence | Screenshot before entry |
| Emotion | Confidence 1–10 and emotion tag before entry |
| Pre-trade checklist | Passed? (see 8.4) |

### 6.3 When closing a trade
| Field | Notes |
|---|---|
| Exit price (avg) | If partial exits, use average |
| Closed at | Date/time |
| Exit reason | TP / SL / MANUAL / BREAKEVEN / TRAILING / TIMEOUT |
| Fees + funding | For accurate net PnL |
| Result | Auto: gross PnL, net PnL, R-multiple, % of account |
| Followed plan? | Yes / No |
| Setup quality & execution rating | 1–5 each |
| Mistakes | Multi-select (FOMO, moved SL, early exit, oversized, revenge trade, no SL, chased entry, overtrading) |
| Emotion after | Tag |
| Lessons learned | Free text |
| Screenshot after | Optional |

---

## 7. Emotion & Situation Tracking (Position Check-ins)

The goal is to see **how your psychology changes during a position** and which emotions cost you money.

### 7.1 How it works
- On the trade detail page, an **"Add check-in"** button is always visible while a trade is `OPEN`.
- Each check-in is a quick form (under 15 seconds):
  - **Phase**: BEFORE / DURING / AFTER
  - **Emotion** (chip selector): Calm, Confident, Hopeful, Anxious, Fearful, FOMO, Greedy, Euphoric, Angry, Frustrated, Bored, Regretful
  - **Intensity** slider 1–10
  - **Situation** (chips + free text): "Price near SL", "In profit", "Big news", "Sudden pump/dump", "Sideways", "Hit TP1", "Account in drawdown", "Losing streak"
  - **Urge** (what you want to do): Hold, Move SL, Close early, Add to position, Revenge trade, Nothing
  - **Action taken** (what you did)
  - Current price (optional), note
- All check-ins show on a **vertical timeline** inside the trade page, with the price at that moment.

### 7.2 Emotion constants (`lib/constants.ts`)
```ts
export const EMOTIONS = [
  "CALM","CONFIDENT","HOPEFUL","ANXIOUS","FEARFUL","FOMO",
  "GREEDY","EUPHORIC","ANGRY","FRUSTRATED","BORED","REGRETFUL",
] as const;

export const SITUATIONS = [
  "PRICE_NEAR_SL","IN_PROFIT","IN_LOSS","BIG_NEWS","SUDDEN_PUMP",
  "SUDDEN_DUMP","SIDEWAYS","HIT_TP1","DRAWDOWN","LOSING_STREAK","WINNING_STREAK",
] as const;

export const URGES = [
  "HOLD","MOVE_SL","CLOSE_EARLY","ADD_SIZE","REVENGE_TRADE","NONE",
] as const;

export const MISTAKES = [
  "FOMO","MOVED_SL","EARLY_EXIT","LATE_EXIT","OVERSIZED","REVENGE",
  "NO_SL","CHASED_ENTRY","OVERTRADING","IGNORED_PLAN","NO_CONFIRMATION",
] as const;

export const TIMEFRAMES = ["1m","5m","15m","30m","1h","4h","1D","1W"] as const;
```

### 7.3 Emotion analytics to show
- Win rate and average R **by entry emotion** (e.g., "FOMO trades: 22% win rate, avg −0.8R").
- Win rate by confidence level (1–10).
- Most common mistakes and their total $ cost.
- Urge vs. action: how often you acted on "Move SL" / "Close early" and what happened.
- Performance vs. daily mood / sleep / stress (from `DailyLog`).

---

## 8. Money Management Module

### 8.1 Risk settings page (`/risk`)
User sets once (stored in `RiskSettings`):
- Account balance (current balance is computed: starting balance + closed PnL + cash flows)
- Risk per trade % (default 1%)
- Max daily loss % / max weekly loss %
- Max open trades, max total open risk %
- Max leverage
- Default fee rates (maker/taker)
- Minimum R:R
- Pause after N consecutive losses

### 8.2 Position size calculator (`/calculator` and embedded in the new-trade form)

**Inputs**
| Input | Example |
|---|---|
| Balance | 5,000 USDT (auto from current account) |
| Risk % | 1% (default from settings) — or direct $ amount |
| Direction | LONG |
| Entry price | 65,000 |
| Stop loss | 64,000 |
| Take profit(s) | 68,000 |
| Leverage | 5x |
| Fee rate (taker) | 0.055% |
| Maintenance margin rate | 0.5% (for liq estimate) |

**Outputs**
| Output | Formula |
|---|---|
| Risk amount | `balance × risk%` |
| Stop distance | `|entry − SL|` |
| **Quantity (coins)** | `riskAmount / (stopDistance + entry×fee + SL×fee)` (fee-inclusive) |
| **Position value (volume)** | `quantity × entry` |
| Margin required | `positionValue / leverage` |
| Margin as % of balance | `margin / balance × 100` |
| Liquidation estimate (isolated) | LONG: `entry × (1 − 1/lev + mmr)` · SHORT: `entry × (1 + 1/lev − mmr)` |
| R:R per TP | `|TP − entry| / stopDistance` |
| Potential profit per TP | `|TP − entry| × qty − fees` |
| Estimated fees (round trip) | `qty × entry × fee + qty × exit × fee` |
| Break-even price | `entry × (1 + 2×fee)` for LONG, `entry × (1 − 2×fee)` for SHORT |

**Warnings (shown as red/yellow banners)**
- Stop loss on wrong side of entry (e.g., LONG with SL above entry).
- Liquidation price is **closer than the stop loss** → you'd be liquidated before SL.
- Leverage above `maxLeverage`.
- R:R below `minRR`.
- Adding this trade exceeds `maxOpenRiskPct` or `maxOpenTrades`.
- Daily/weekly loss limit reached → "Trading locked for today" (soft block with override confirmation).
- Margin required > available balance.

### 8.3 `src/lib/calc.ts`
```ts
export type Direction = "LONG" | "SHORT";

export interface SizeInput {
  balance: number;
  riskPct?: number;        // use either riskPct or riskAmount
  riskAmount?: number;
  direction: Direction;
  entry: number;
  stopLoss: number;
  takeProfits?: number[];
  leverage: number;
  feePct: number;          // per side, e.g. 0.055 means 0.055%
  maintenanceMarginPct?: number; // e.g. 0.5
}

export interface SizeResult {
  riskAmount: number;
  stopDistance: number;
  quantity: number;
  positionValue: number;
  margin: number;
  marginPctOfBalance: number;
  liquidationPrice: number;
  breakEven: number;
  estFees: number;
  targets: { price: number; rr: number; profit: number }[];
  warnings: string[];
}

export function calculatePosition(i: SizeInput): SizeResult {
  const warnings: string[] = [];
  const fee = i.feePct / 100;
  const mmr = (i.maintenanceMarginPct ?? 0.5) / 100;

  const riskAmount = i.riskAmount ?? i.balance * ((i.riskPct ?? 1) / 100);
  const stopDistance = Math.abs(i.entry - i.stopLoss);

  // Validate SL side
  if (i.direction === "LONG" && i.stopLoss >= i.entry)
    warnings.push("Stop loss must be below entry for a LONG.");
  if (i.direction === "SHORT" && i.stopLoss <= i.entry)
    warnings.push("Stop loss must be above entry for a SHORT.");

  // Fee-inclusive size: loss at SL = qty*(distance) + fees on entry & exit
  const perUnitLoss = stopDistance + i.entry * fee + i.stopLoss * fee;
  const quantity = perUnitLoss > 0 ? riskAmount / perUnitLoss : 0;

  const positionValue = quantity * i.entry;
  const margin = positionValue / i.leverage;

  const liquidationPrice =
    i.direction === "LONG"
      ? i.entry * (1 - 1 / i.leverage + mmr)
      : i.entry * (1 + 1 / i.leverage - mmr);

  const breakEven =
    i.direction === "LONG" ? i.entry * (1 + 2 * fee) : i.entry * (1 - 2 * fee);

  const estFees = quantity * i.entry * fee + quantity * i.stopLoss * fee;

  const targets = (i.takeProfits ?? []).map((tp) => {
    const dist = Math.abs(tp - i.entry);
    const gross = dist * quantity;
    const fees = quantity * i.entry * fee + quantity * tp * fee;
    return { price: tp, rr: stopDistance ? dist / stopDistance : 0, profit: gross - fees };
  });

  // Liquidation before stop-loss?
  const liqBeforeSL =
    i.direction === "LONG"
      ? liquidationPrice >= i.stopLoss
      : liquidationPrice <= i.stopLoss;
  if (liqBeforeSL)
    warnings.push("Liquidation price is hit before your stop loss. Lower leverage.");

  if (margin > i.balance) warnings.push("Required margin exceeds balance.");

  return {
    riskAmount,
    stopDistance,
    quantity,
    positionValue,
    margin,
    marginPctOfBalance: (margin / i.balance) * 100,
    liquidationPrice,
    breakEven,
    estFees,
    targets,
    warnings,
  };
}

// ---------- Result calculation when closing ----------
export function calculateResult(p: {
  direction: Direction;
  entry: number;
  exit: number;
  quantity: number;
  fees: number;
  fundingFees?: number;
  riskAmount: number;
  balanceAtOpen?: number;
}) {
  const diff = p.direction === "LONG" ? p.exit - p.entry : p.entry - p.exit;
  const grossPnl = diff * p.quantity;
  const netPnl = grossPnl - p.fees + (p.fundingFees ?? 0);
  const rMultiple = p.riskAmount ? netPnl / p.riskAmount : 0;
  const pnlPct = p.balanceAtOpen ? (netPnl / p.balanceAtOpen) * 100 : undefined;
  return { grossPnl, netPnl, rMultiple, pnlPct };
}
```

**Example check** (LONG, balance 5,000, risk 1%, entry 65,000, SL 64,000, fee 0.055%):
- risk = $50, distance = 1,000
- per-unit loss ≈ 1,000 + 35.75 + 35.20 = 1,070.95
- quantity ≈ 0.04669 BTC → position value ≈ $3,035 → margin at 5x ≈ $607

### 8.4 Pre-trade checklist (`pre-trade-checklist.tsx`)
Shown before saving a new trade; items come from the selected strategy's `rules` plus fixed items:
- [ ] Stop loss is set and placed on the exchange
- [ ] Risk ≤ my max risk per trade
- [ ] R:R ≥ minimum
- [ ] Setup matches my strategy rules
- [ ] Higher-timeframe trend checked
- [ ] No major news in the next hour
- [ ] I am calm (emotion check: not FOMO / angry / revenge)
- [ ] I have not hit my daily loss limit

Store the result as `checklistPassed` (boolean) and optionally the list of unchecked items in notes.

---

## 9. Pages & Features

### 9.1 Dashboard (`/`)
- Current balance, today's PnL, week PnL, month PnL
- Open trades (with risk, unrealized note, "Add check-in" quick button)
- Daily risk meter: used vs. max daily loss
- Win rate, profit factor, expectancy, average R (last 30 trades)
- Equity curve (mini)
- Last 5 trades
- Warning banners: daily limit reached, losing streak, open risk too high

### 9.2 Trades list (`/trades`)
- Table with columns: date, symbol, direction, strategy, entry, exit, size, PnL $, R, status, emotion tag
- Filters: date range, symbol, direction, strategy, status, tag, win/loss, mistake, emotion
- Sort + pagination + search
- Export filtered rows as CSV

### 9.3 New / edit trade (`/trades/new`)
Sections in a stepper or single page:
1. **Setup**: symbol, direction, strategy, timeframe, trend, thesis, invalidation
2. **Risk**: embedded calculator → fills quantity, margin, risk amount
3. **Checklist** + emotion before entry (tag + confidence)
4. **Screenshot** upload
5. Save as `PLANNED` or `OPEN`

### 9.4 Trade detail (`/trades/[id]`)
- Summary card (entry, SL, TPs, size, leverage, R:R, liq price)
- **Emotion/situation timeline** with "Add check-in"
- Close trade dialog (exit price, fees, reason → auto PnL, R)
- Partial close support (optional phase 2)
- Review form: followed plan, ratings, mistakes, lessons
- Before/after screenshots

### 9.5 Calculator (`/calculator`)
Standalone version of 8.2 with a button **"Create trade from this calculation"** that pre-fills the new-trade form.

### 9.6 Analytics (`/analytics`)
Metrics:
| Metric | Formula |
|---|---|
| Win rate | wins / total closed |
| Average win / loss | mean of positive / negative netPnl |
| Profit factor | gross profit / gross loss |
| Expectancy ($) | `winRate × avgWin − (1 − winRate) × avgLoss` |
| Expectancy (R) | mean of rMultiple |
| Max drawdown | largest peak-to-trough drop of equity curve |
| Best / worst trade | by $ and R |
| Max consecutive wins / losses | streak counters |
| Average holding time | `closedAt − openedAt` |
| Total fees paid | sum fees + funding |

Charts:
- Equity curve (with cash flows excluded from performance)
- PnL by day / week / month (bar)
- Performance by strategy, symbol, direction, timeframe
- Performance by weekday and by hour of day
- **Performance by emotion, confidence, and mistake**
- R-multiple distribution histogram
- Planned R:R vs. realized R

### 9.7 Review (`/review`)
Weekly/monthly review form with auto-filled stats; fields: what went well, what went badly, repeated patterns, action plan for next period.

### 9.8 Settings (`/settings`)
- Manage strategies (with rules for checklist), tags, custom emotions
- Deposit / withdrawal log
- Export all data (CSV + JSON), import CSV (from exchange history, phase 2)
- Database backup button (download `dev.db`)
- Theme (dark/light)

---

## 10. Server Actions & Validation

`src/lib/validators.ts`
```ts
import { z } from "zod";

export const tradeSchema = z.object({
  symbol: z.string().min(2).transform((s) => s.toUpperCase()),
  exchange: z.string().default("Bybit"),
  marketType: z.enum(["SPOT", "FUTURES"]),
  direction: z.enum(["LONG", "SHORT"]),
  strategyId: z.coerce.number().optional(),
  timeframe: z.string().optional(),
  entryPrice: z.coerce.number().positive(),
  stopLoss: z.coerce.number().positive(),       // mandatory
  takeProfit1: z.coerce.number().positive().optional(),
  quantity: z.coerce.number().positive(),
  leverage: z.coerce.number().min(1).default(1),
  riskAmount: z.coerce.number().positive(),
  thesis: z.string().optional(),
  emotionBefore: z.coerce.number().min(1).max(10).optional(),
  emotionBeforeTag: z.string().optional(),
}).refine(
  (d) => (d.direction === "LONG" ? d.stopLoss < d.entryPrice : d.stopLoss > d.entryPrice),
  { message: "Stop loss is on the wrong side of entry", path: ["stopLoss"] }
);

export const checkInSchema = z.object({
  tradeId: z.coerce.number(),
  phase: z.enum(["BEFORE", "DURING", "AFTER"]),
  emotion: z.string(),
  intensity: z.coerce.number().min(1).max(10),
  situation: z.string().optional(),
  urge: z.string().optional(),
  actionTaken: z.string().optional(),
  priceAtTime: z.coerce.number().optional(),
  note: z.string().optional(),
});
```

`src/actions/trade-actions.ts` (example)
```ts
"use server";
import { prisma } from "@/lib/prisma";
import { tradeSchema } from "@/lib/validators";
import { calculateResult } from "@/lib/calc";
import { revalidatePath } from "next/cache";

export async function createTrade(raw: unknown) {
  const data = tradeSchema.parse(raw);
  const positionValue = data.quantity * data.entryPrice;
  const trade = await prisma.trade.create({
    data: {
      ...data,
      positionValue,
      margin: positionValue / data.leverage,
      status: "OPEN",
    },
  });
  revalidatePath("/trades");
  return trade.id;
}

export async function closeTrade(id: number, exit: number, fees: number, funding: number, reason: string) {
  const t = await prisma.trade.findUniqueOrThrow({ where: { id } });
  const r = calculateResult({
    direction: t.direction as "LONG" | "SHORT",
    entry: t.entryPrice, exit, quantity: t.quantity,
    fees, fundingFees: funding, riskAmount: t.riskAmount,
    balanceAtOpen: t.balanceAtOpen ?? undefined,
  });
  await prisma.trade.update({
    where: { id },
    data: {
      status: "CLOSED", closedAt: new Date(), avgExitPrice: exit,
      exitReason: reason, fees, fundingFees: funding, ...r,
    },
  });
  revalidatePath("/trades"); revalidatePath("/");
}
```

Other actions: `updateTrade`, `deleteTrade`, `cancelTrade`, `addCheckIn`, `saveRiskSettings`, `addCashFlow`, `saveDailyLog`, `saveReview`.

---

## 11. Current Balance Logic

```
currentBalance = startingBalance
               + Σ netPnl (CLOSED trades)
               + Σ deposits − Σ withdrawals
```
- `balanceAtOpen` is stored on each trade when opened (so risk % history stays accurate).
- Daily loss = Σ netPnl of trades closed today (+ optionally unrealized risk of open trades).
- Open risk = Σ `riskAmount` of all `OPEN` trades (use the remaining risk if SL moved to breakeven).

---

## 12. UI / UX Guidelines

- Dark theme default (traders live in dark mode), green = profit, red = loss.
- Mobile-friendly: you'll want to add check-ins from your phone while in a trade (responsive layout, big chips and sliders).
- Keyboard shortcut: `N` = new trade, `C` = calculator.
- Emotion chips with emoji for fast selection (😌 calm, 😰 anxious, 🤑 greedy, 😡 angry, 🥶 fear, 🔥 FOMO).
- Show **R** next to every $ amount — it's what matters most.
- Never allow saving a trade without stop loss and risk amount.

---

## 13. Build Phases (Recommended Order)

### Phase 1 — Foundation
- [ ] Create project, install deps, configure Tailwind + shadcn
- [ ] Prisma schema + migration + seed (default `RiskSettings`, a few strategies)
- [ ] Layout with sidebar navigation

### Phase 2 — Money management
- [ ] `lib/calc.ts` + unit tests (`calc.test.ts`)
- [ ] Risk settings page
- [ ] Calculator page with warnings

### Phase 3 — Core journal
- [ ] Trade form (validation, embedded calculator, checklist)
- [ ] Trade list with filters
- [ ] Trade detail + close trade dialog (auto PnL/R)
- [ ] Screenshot upload

### Phase 4 — Emotions & situations
- [ ] Check-in form + timeline on trade page
- [ ] Daily log (sleep / mood / stress)
- [ ] Mistake tags + review form after close

### Phase 5 — Analytics & discipline
- [ ] Dashboard with stats and equity curve
- [ ] Analytics page (strategy, emotion, mistake, time-based)
- [ ] Daily/weekly loss lock and streak warnings
- [ ] Weekly/monthly review page

### Phase 6 — Polish
- [ ] CSV/JSON export, DB backup
- [ ] Dark/light theme, mobile polish
- [ ] Optional: Auth.js password, deploy (Vercel + Neon/Postgres), PWA install

### Optional / Future Ideas
- Import trades from exchange API (Bybit/Binance, read-only keys) or CSV
- Live price via exchange WebSocket to show unrealized PnL
- Partial exits and scaling in/out (separate `TradeExecution` table)
- Telegram bot reminder: "Add a check-in" every 30–60 minutes while a trade is open
- Trading-plan page with rules you must read before every session
- Tilt detector: warn if 2+ losses in a row + angry/frustrated check-in

---

## 14. Tests

`src/tests/calc.test.ts`
```ts
import { describe, it, expect } from "vitest";
import { calculatePosition, calculateResult } from "@/lib/calc";

describe("calculatePosition", () => {
  it("sizes a long so that loss at SL ≈ risk amount", () => {
    const r = calculatePosition({
      balance: 5000, riskPct: 1, direction: "LONG",
      entry: 65000, stopLoss: 64000, leverage: 5, feePct: 0.055,
    });
    const lossAtSL = r.quantity * 1000 + r.estFees;
    expect(lossAtSL).toBeCloseTo(50, 1);
  });

  it("warns when SL is on the wrong side", () => {
    const r = calculatePosition({
      balance: 1000, riskPct: 1, direction: "LONG",
      entry: 100, stopLoss: 105, leverage: 2, feePct: 0.05,
    });
    expect(r.warnings.length).toBeGreaterThan(0);
  });
});

describe("calculateResult", () => {
  it("calculates R multiple", () => {
    const r = calculateResult({
      direction: "SHORT", entry: 100, exit: 90, quantity: 1,
      fees: 0, riskAmount: 5,
    });
    expect(r.rMultiple).toBe(2);
  });
});
```

Add to `package.json`: `"test": "vitest"`.

---

## 15. Run & Backup

```bash
npm run dev            # http://localhost:3000
npx prisma studio      # browse/edit data
npm test               # unit tests
```

Backup: copy `prisma/dev.db` regularly (or use the in-app backup button). Keep the file out of Git (`.gitignore`).

---

## 16. Disclaimer

This app is a journaling and planning tool. Liquidation prices and fee calculations are **estimates** — always verify with your exchange's own calculator before placing an order. This is not financial advice.
