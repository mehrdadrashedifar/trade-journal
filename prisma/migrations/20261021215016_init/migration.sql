-- CreateTable
CREATE TABLE "RiskSettings" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT DEFAULT 1,
    "startingBalance" REAL NOT NULL DEFAULT 1000,
    "currency" TEXT NOT NULL DEFAULT 'USDT',
    "timezone" TEXT NOT NULL DEFAULT 'UTC',
    "riskPerTradePct" REAL NOT NULL DEFAULT 1,
    "maxDailyLossPct" REAL NOT NULL DEFAULT 3,
    "maxWeeklyLossPct" REAL NOT NULL DEFAULT 6,
    "maxOpenRiskPct" REAL NOT NULL DEFAULT 3,
    "maxOpenTrades" INTEGER NOT NULL DEFAULT 3,
    "maxLeverage" REAL NOT NULL DEFAULT 10,
    "defaultTakerFeePct" REAL NOT NULL DEFAULT 0.055,
    "defaultMakerFeePct" REAL NOT NULL DEFAULT 0.02,
    "maintenanceMarginPct" REAL NOT NULL DEFAULT 0.5,
    "minRR" REAL NOT NULL DEFAULT 1.5,
    "maxConsecLosses" INTEGER NOT NULL DEFAULT 3,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "CashFlow" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "type" TEXT NOT NULL,
    "amount" REAL NOT NULL,
    "note" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "Strategy" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "rules" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "Tag" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "name" TEXT NOT NULL
);

-- CreateTable
CREATE TABLE "TradeTag" (
    "tradeId" INTEGER NOT NULL,
    "tagId" INTEGER NOT NULL,

    PRIMARY KEY ("tradeId", "tagId"),
    CONSTRAINT "TradeTag_tradeId_fkey" FOREIGN KEY ("tradeId") REFERENCES "Trade" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "TradeTag_tagId_fkey" FOREIGN KEY ("tagId") REFERENCES "Tag" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Mistake" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "code" TEXT NOT NULL,
    "label" TEXT NOT NULL
);

-- CreateTable
CREATE TABLE "TradeMistake" (
    "tradeId" INTEGER NOT NULL,
    "mistakeId" INTEGER NOT NULL,

    PRIMARY KEY ("tradeId", "mistakeId"),
    CONSTRAINT "TradeMistake_tradeId_fkey" FOREIGN KEY ("tradeId") REFERENCES "Trade" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "TradeMistake_mistakeId_fkey" FOREIGN KEY ("mistakeId") REFERENCES "Mistake" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Trade" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "exchange" TEXT NOT NULL DEFAULT 'Bybit',
    "symbol" TEXT NOT NULL,
    "marketType" TEXT NOT NULL DEFAULT 'FUTURES',
    "direction" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'OPEN',
    "strategyId" INTEGER,
    "timeframe" TEXT,
    "marketTrend" TEXT,
    "plannedEntry" REAL,
    "stopLoss" REAL NOT NULL,
    "takeProfit1" REAL,
    "takeProfit2" REAL,
    "takeProfit3" REAL,
    "plannedRR" REAL,
    "riskAmount" REAL NOT NULL,
    "riskPct" REAL,
    "balanceAtOpen" REAL,
    "thesis" TEXT,
    "invalidation" TEXT,
    "openedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "entryPrice" REAL NOT NULL,
    "quantity" REAL NOT NULL,
    "positionValue" REAL NOT NULL,
    "leverage" REAL NOT NULL DEFAULT 1,
    "margin" REAL,
    "marginMode" TEXT,
    "orderType" TEXT,
    "liqPrice" REAL,
    "feesPct" REAL,
    "closedAt" DATETIME,
    "avgExitPrice" REAL,
    "exitReason" TEXT,
    "fees" REAL NOT NULL DEFAULT 0,
    "fundingFees" REAL NOT NULL DEFAULT 0,
    "grossPnl" REAL,
    "netPnl" REAL,
    "rMultiple" REAL,
    "pnlPct" REAL,
    "maxFavorable" REAL,
    "maxAdverse" REAL,
    "followedPlan" BOOLEAN,
    "setupQuality" INTEGER,
    "executionRating" INTEGER,
    "lessons" TEXT,
    "notes" TEXT,
    "checklistPassed" BOOLEAN,
    "checklistJson" TEXT,
    "screenshotBefore" TEXT,
    "screenshotAfter" TEXT,
    "emotionBefore" INTEGER,
    "emotionBeforeTag" TEXT,
    "emotionAfterTag" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Trade_strategyId_fkey" FOREIGN KEY ("strategyId") REFERENCES "Strategy" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "CheckIn" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "tradeId" INTEGER NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "phase" TEXT NOT NULL,
    "emotion" TEXT NOT NULL,
    "intensity" INTEGER NOT NULL,
    "situations" TEXT,
    "situationNote" TEXT,
    "priceAtTime" REAL,
    "unrealizedPnl" REAL,
    "urge" TEXT,
    "actionTaken" TEXT,
    "note" TEXT,
    "physical" TEXT,
    CONSTRAINT "CheckIn_tradeId_fkey" FOREIGN KEY ("tradeId") REFERENCES "Trade" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "DailyLog" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "date" DATETIME NOT NULL,
    "sleepHours" REAL,
    "mood" INTEGER,
    "stress" INTEGER,
    "focus" INTEGER,
    "planForDay" TEXT,
    "reviewOfDay" TEXT,
    "followedRules" BOOLEAN
);

-- CreateTable
CREATE TABLE "Review" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "type" TEXT NOT NULL,
    "periodStart" DATETIME NOT NULL,
    "periodEnd" DATETIME NOT NULL,
    "wentWell" TEXT,
    "wentBadly" TEXT,
    "patterns" TEXT,
    "actionPlan" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateIndex
CREATE INDEX "CashFlow_createdAt_idx" ON "CashFlow"("createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "Strategy_name_key" ON "Strategy"("name");

-- CreateIndex
CREATE UNIQUE INDEX "Tag_name_key" ON "Tag"("name");

-- CreateIndex
CREATE INDEX "TradeTag_tagId_idx" ON "TradeTag"("tagId");

-- CreateIndex
CREATE UNIQUE INDEX "Mistake_code_key" ON "Mistake"("code");

-- CreateIndex
CREATE INDEX "TradeMistake_mistakeId_idx" ON "TradeMistake"("mistakeId");

-- CreateIndex
CREATE INDEX "Trade_symbol_idx" ON "Trade"("symbol");

-- CreateIndex
CREATE INDEX "Trade_status_idx" ON "Trade"("status");

-- CreateIndex
CREATE INDEX "Trade_openedAt_idx" ON "Trade"("openedAt");

-- CreateIndex
CREATE INDEX "Trade_closedAt_idx" ON "Trade"("closedAt");

-- CreateIndex
CREATE INDEX "Trade_strategyId_idx" ON "Trade"("strategyId");

-- CreateIndex
CREATE INDEX "CheckIn_tradeId_idx" ON "CheckIn"("tradeId");

-- CreateIndex
CREATE INDEX "CheckIn_createdAt_idx" ON "CheckIn"("createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "DailyLog_date_key" ON "DailyLog"("date");
