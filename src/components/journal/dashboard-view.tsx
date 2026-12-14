"use client";

import { useMemo } from "react";
import { useJournal } from "./store";
import { computeDerived } from "./derive";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { StatCard, WarningBanner, DirectionBadge, StatusBadge, EmptyState } from "./ui-bits";
import { equityCurve, type TradeLike } from "@/lib/stats";
import { fmtMoney, fmtNum, fmtR, fmtDateTime, pnlColor } from "@/lib/format";
import {
  AreaChart,
  Area,
  ResponsiveContainer,
  Tooltip as ReTooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Wallet,
  CalendarDays,
  BarChart3,
  ShieldAlert,
  Plus,
  Sparkles,
  MessageSquarePlus,
  Inbox,
} from "lucide-react";
import { loadDemoData } from "@/actions/settings-actions";
import { toast } from "sonner";

export function DashboardView() {
  const { data, openDetail, openTradeForm, refresh, setView } = useJournal();
  const derived = useMemo(() => (data ? computeDerived(data) : null), [data]);

  if (!data || !derived) return null;
  const currency = derived.currency;

  const eq = equityCurve(data.trades as unknown as TradeLike[], data.settings?.startingBalance ?? 0).slice(-60);
  const recent = [...data.trades]
    .sort((a, b) => new Date(b.openedAt).getTime() - new Date(a.openedAt).getTime())
    .slice(0, 5);

  async function handleDemo() {
    const res = await loadDemoData();
    if (!res.ok) return toast.error(res.error);
    toast.success("Demo journal loaded");
    await refresh();
  }

  return (
    <div className="space-y-5">
      {/* Warnings */}
      {derived.warnings.length > 0 && (
        <div className="space-y-2">
          {derived.warnings.map((w, i) => (
            <WarningBanner key={i} level={w.level} text={w.text} />
          ))}
        </div>
      )}

      {/* Stat cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Current balance"
          value={fmtMoney(derived.balance, currency)}
          sub={
            <span className={pnlColor(derived.closedPnl)}>
              {fmtMoney(derived.closedPnl, currency)} from trading
            </span>
          }
          icon={<Wallet className="h-4 w-4" />}
        />
        <StatCard
          label="Today's PnL"
          value={fmtMoney(derived.todayPnl, currency)}
          valueClass={pnlColor(derived.todayPnl)}
          sub={`Daily loss used ${fmtNum(derived.dailyLossPctUsed, 0)}% of ${data.settings?.maxDailyLossPct}%`}
          icon={<CalendarDays className="h-4 w-4" />}
        />
        <StatCard
          label="Week PnL"
          value={fmtMoney(derived.weekPnl, currency)}
          valueClass={pnlColor(derived.weekPnl)}
          sub={`Month ${fmtMoney(derived.monthPnl, currency)}`}
          icon={<BarChart3 className="h-4 w-4" />}
        />
        <StatCard
          label="Open risk"
          value={`${fmtNum(derived.openRiskPct, 2)}%`}
          valueClass={derived.openRiskPct > (data.settings?.maxOpenRiskPct ?? 100) ? "text-red-400" : undefined}
          sub={`${fmtMoney(derived.openRisk, currency)} across ${derived.openTrades.length} open trades`}
          icon={<ShieldAlert className="h-4 w-4" />}
        />
      </div>

      {/* Risk meter + last-30 stats */}
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2 bg-card/60">
          <CardHeader className="pb-0">
            <CardTitle className="text-sm font-medium text-muted-foreground">Equity curve</CardTitle>
          </CardHeader>
          <CardContent className="pt-3">
            {eq.length < 2 ? (
              <p className="py-10 text-center text-sm text-muted-foreground">
                Close at least two trades to draw the equity curve.
              </p>
            ) : (
              <ResponsiveContainer width="100%" height={220}>
                <AreaChart data={eq} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="eqFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#10b981" stopOpacity={0.35} />
                      <stop offset="100%" stopColor="#10b981" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <XAxis dataKey="idx" tick={{ fontSize: 10, fill: "#71717a" }} axisLine={false} tickLine={false} />
                  <YAxis
                    tick={{ fontSize: 10, fill: "#71717a" }}
                    axisLine={false}
                    tickLine={false}
                    width={64}
                    domain={["auto", "auto"]}
                    tickFormatter={(v: number) => fmtNum(v, 0)}
                  />
                  <ReTooltip
                    contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 8, fontSize: 12 }}
                    labelFormatter={() => ""}
                    formatter={(value: number, name: string) =>
                      name === "equity" ? [fmtMoney(value, currency), "Equity"] : [fmtMoney(value, currency), "Trade PnL"]
                    }
                  />
                  <Area type="monotone" dataKey="equity" stroke="#10b981" strokeWidth={2} fill="url(#eqFill)" />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card className="bg-card/60">
          <CardHeader className="pb-0">
            <CardTitle className="text-sm font-medium text-muted-foreground">Discipline today</CardTitle>
          </CardHeader>
          <CardContent className="pt-3 space-y-4">
            <div>
              <div className="mb-1.5 flex items-center justify-between text-xs">
                <span className="text-muted-foreground">Daily loss limit</span>
                <span className="font-mono">
                  {fmtMoney(derived.dailyLossUsed, currency)} / {fmtMoney(derived.dailyLossMax, currency)}
                </span>
              </div>
              <Progress value={derived.dailyLossPctUsed} className="h-2.5" />
            </div>
            <div className="space-y-1.5 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Open trades</span>
                <span className="font-mono">
                  {derived.openTrades.length} / {data.settings?.maxOpenTrades}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Win rate (last 30)</span>
                <span className="font-mono">{fmtNum(derived.stats.winRate, 1)}%</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Avg R (last 30)</span>
                <span className={`font-mono ${pnlColor(derived.stats.avgR)}`}>{fmtR(derived.stats.avgR)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Consecutive losses</span>
                <span className={`font-mono ${derived.consecLosses >= (data.settings?.maxConsecLosses ?? 3) ? "text-red-400" : ""}`}>
                  {derived.consecLosses}
                </span>
              </div>
            </div>
            <Button variant="outline" size="sm" className="w-full" onClick={() => setView("calculator")}>
              Position calculator
            </Button>
          </CardContent>
        </Card>
      </div>

      {/* Open trades */}
      <div>
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-sm font-semibold">Open positions</h2>
          {derived.plannedTrades.length > 0 && (
            <Button variant="ghost" size="sm" onClick={() => setView("trades")} className="text-xs text-muted-foreground">
              {derived.plannedTrades.length} planned →
            </Button>
          )}
        </div>
        {derived.openTrades.length === 0 ? (
          <EmptyState
            icon={<Inbox className="h-8 w-8" />}
            title="No open positions"
            description="When you take a trade, it appears here with its risk and check-in timeline."
          />
        ) : (
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {derived.openTrades.map((t) => {
              const checkIns = t.checkIns.length;
              return (
                <Card
                  key={t.id}
                  className="cursor-pointer bg-card/60 hover:bg-accent/40 transition-colors"
                  onClick={() => openDetail(t.id)}
                >
                  <CardContent className="p-4 space-y-3">
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-semibold">{t.symbol}</span>
                      <DirectionBadge direction={t.direction} />
                      <Badge variant="outline" className="ml-auto text-muted-foreground">
                        {t.leverage > 1 ? `${fmtNum(t.leverage, 0)}x · ` : ""}{fmtMoney(t.riskAmount, currency)} risk
                      </Badge>
                    </div>
                    <div className="grid grid-cols-3 gap-2 text-xs">
                      <div>
                        <p className="text-muted-foreground">Entry</p>
                        <p className="font-mono">{fmtMoney(t.entryPrice, "", t.entryPrice >= 1000 ? 0 : 2)}</p>
                      </div>
                      <div>
                        <p className="text-muted-foreground">Stop</p>
                        <p className="font-mono text-red-400">{fmtMoney(t.stopLoss, "", t.stopLoss >= 1000 ? 0 : 2)}</p>
                      </div>
                      <div>
                        <p className="text-muted-foreground">TP1</p>
                        <p className="font-mono text-emerald-400">{t.takeProfit1 ? fmtMoney(t.takeProfit1, "", t.takeProfit1 >= 1000 ? 0 : 2) : "—"}</p>
                      </div>
                    </div>
                    <div className="flex items-center justify-between text-xs text-muted-foreground">
                      <span>Opened {fmtDateTime(t.openedAt)}</span>
                      <Button
                        size="sm"
                        variant="secondary"
                        className="h-7 text-xs"
                        onClick={(e) => {
                          e.stopPropagation();
                          openDetail(t.id);
                        }}
                      >
                        <MessageSquarePlus className="h-3.5 w-3.5" />
                        {checkIns > 0 ? `${checkIns} check-in${checkIns > 1 ? "s" : ""}` : "Check in"}
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>

      {/* Recent trades */}
      <div>
        <h2 className="mb-2 text-sm font-semibold">Recent trades</h2>
        {recent.length === 0 ? (
          <EmptyState
            icon={<Sparkles className="h-8 w-8" />}
            title="Your journal is empty"
            description="Log your first trade, or load a realistic demo journal to explore every feature."
            action={
              <div className="flex gap-2">
                <Button onClick={() => openTradeForm()}>
                  <Plus className="h-4 w-4" /> New trade
                </Button>
                <Button variant="outline" onClick={handleDemo}>
                  Load demo data
                </Button>
              </div>
            }
          />
        ) : (
          <div className="space-y-2">
            {recent.map((t) => (
              <button
                key={t.id}
                onClick={() => openDetail(t.id)}
                className="flex w-full flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border border-border/60 bg-card/50 px-4 py-2.5 text-left text-sm hover:bg-accent/40 transition-colors"
              >
                <span className="font-mono font-medium">{t.symbol}</span>
                <DirectionBadge direction={t.direction} />
                <StatusBadge status={t.status} />
                <span className="text-xs text-muted-foreground">{t.strategy?.name ?? "No strategy"}</span>
                <span className="ml-auto font-mono text-xs text-muted-foreground">
                  {fmtDateTime(t.closedAt ?? t.openedAt)}
                </span>
                {t.status === "CLOSED" && (
                  <span className={`w-28 text-right font-mono text-sm ${pnlColor(t.netPnl)}`}>
                    {fmtMoney(t.netPnl ?? 0, currency)} · {fmtR(t.rMultiple ?? 0)}
                  </span>
                )}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
