"use client";

import { useMemo } from "react";
import { useJournal } from "./store";
import { computeDerived } from "./derive";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatCard, EmptyState } from "./ui-bits";
import { overallStats, groupStats, rDistribution, pnlByDay, equityCurve, mistakeList, type TradeLike } from "@/lib/stats";
import { fmtMoney, fmtNum, fmtR, fmtPct, pnlColor, fmtDuration } from "@/lib/format";
import { MISTAKE_LABEL, EMOTION_EMOJI } from "@/lib/constants";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  Cell,
  ScatterChart,
  Scatter,
  XAxis,
  YAxis,
  ZAxis,
  Tooltip as ReTooltip,
  CartesianGrid,
} from "recharts";
import { Microscope } from "lucide-react";

const AXIS = { fontSize: 10, fill: "#71717a" };
const TOOLTIP_STYLE = {
  background: "var(--popover)",
  border: "1px solid var(--border)",
  borderRadius: 8,
  fontSize: 12,
};

function PnlBars({ data, height = 200 }: { data: { key: string; totalPnl: number; count: number; winRate: number }[]; height?: number }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
        <XAxis dataKey="key" tick={AXIS} axisLine={false} tickLine={false} interval={0} angle={data.length > 6 ? -20 : 0} textAnchor={data.length > 6 ? "end" : "middle"} height={data.length > 6 ? 50 : 20} />
        <YAxis tick={AXIS} axisLine={false} tickLine={false} width={56} tickFormatter={(v: number) => fmtNum(v, 0)} />
        <ReTooltip
          contentStyle={TOOLTIP_STYLE}
          cursor={{ fill: "var(--accent)", opacity: 0.4 }}
          formatter={(value: number, _name, entry) => {
            const p = entry?.payload as { count: number; winRate: number } | undefined;
            return [`${fmtMoney(value)} · ${p?.count ?? 0} trades · ${fmtNum(p?.winRate ?? 0, 0)}% WR`, "PnL"];
          }}
        />
        <Bar dataKey="totalPnl" radius={[4, 4, 0, 0]} maxBarSize={42}>
          {data.map((d, i) => (
            <Cell key={i} fill={d.totalPnl >= 0 ? "#10b981" : "#ef4444"} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

export function AnalyticsView() {
  const { data } = useJournal();
  const derived = useMemo(() => (data ? computeDerived(data) : null), [data]);

  const trades = useMemo(() => (data?.trades ?? []) as unknown as TradeLike[], [data]);
  const stats = useMemo(() => overallStats(trades, data?.settings?.startingBalance ?? 0), [trades, data?.settings?.startingBalance]);

  const byStrategy = useMemo(
    () => groupStats(trades, (t) => String(t.strategyId ?? null)).map((g) => ({
      ...g,
      key: data?.strategies.find((s) => String(s.id) === g.key)?.name ?? "No strategy",
    })),
    [trades, data?.strategies]
  );
  const bySymbol = useMemo(() => groupStats(trades, (t) => t.symbol), [trades]);
  const byDirection = useMemo(() => groupStats(trades, (t) => t.direction), [trades]);
  const byTimeframe = useMemo(() => groupStats(trades, (t) => t.timeframe ?? null), [trades]);
  const byEmotion = useMemo(
    () =>
      groupStats(trades, (t) => t.emotionBeforeTag ?? null).map((g) => ({
        ...g,
        key: `${EMOTION_EMOJI[g.key] ?? ""} ${g.key}`,
      })),
    [trades]
  );
  const byMistake = useMemo(() => {
    const map = new Map<string, { pnl: number; count: number; wins: number }>();
    for (const t of trades) {
      if (t.status !== "CLOSED") continue;
      for (const m of mistakeList(t)) {
        const cur = map.get(m) ?? { pnl: 0, count: 0, wins: 0 };
        cur.pnl += t.netPnl ?? 0;
        cur.count++;
        if ((t.netPnl ?? 0) > 0) cur.wins++;
        map.set(m, cur);
      }
    }
    return Array.from(map.entries())
      .map(([key, v]) => ({ key: MISTAKE_LABEL[key] ?? key, totalPnl: v.pnl, count: v.count, winRate: (v.wins / v.count) * 100 }))
      .sort((a, b) => a.totalPnl - b.totalPnl);
  }, [trades]);

  const byWeekday = useMemo(() => {
    const names = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    const buckets = names.map((n) => ({ key: n, totalPnl: 0, count: 0, wins: 0 }));
    for (const t of trades) {
      if (t.status !== "CLOSED" || !t.closedAt) continue;
      const d = new Date(t.closedAt as unknown as string).getDay();
      buckets[d].totalPnl += t.netPnl ?? 0;
      buckets[d].count++;
      if ((t.netPnl ?? 0) > 0) buckets[d].wins++;
    }
    return buckets.map((b) => ({ ...b, winRate: b.count ? (b.wins / b.count) * 100 : 0 }));
  }, [trades]);

  const rDist = useMemo(() => rDistribution(trades), [trades]);
  const daily = useMemo(() => pnlByDay(trades, 30), [trades]);
  const eq = useMemo(
    () => equityCurve(trades, data?.settings?.startingBalance ?? 0),
    [trades, data?.settings?.startingBalance]
  );
  const scatter = useMemo(
    () =>
      trades
        .filter((t) => t.status === "CLOSED" && t.plannedRR)
        .map((t) => ({ planned: t.plannedRR ?? 0, realized: t.rMultiple ?? 0, symbol: t.symbol })),
    [trades]
  );
  const byConfidence = useMemo(() => {
    const buckets: { key: string; totalPnl: number; count: number; winRate: number }[] = [];
    for (let c = 1; c <= 10; c++) {
      const list = trades.filter((t) => t.status === "CLOSED" && t.emotionBefore === c);
      if (!list.length) continue;
      const wins = list.filter((t) => (t.netPnl ?? 0) > 0).length;
      buckets.push({
        key: `${c}`,
        totalPnl: list.reduce((a, t) => a + (t.netPnl ?? 0), 0),
        count: list.length,
        winRate: (wins / list.length) * 100,
      });
    }
    return buckets;
  }, [trades]);

  if (!data || !derived) return null;
  const currency = derived.currency;

  if (stats.totalClosed === 0 && data.trades.length === 0) {
    return (
      <EmptyState
        icon={<Microscope className="h-10 w-10" />}
        title="No data to analyze yet"
        description="Analytics unlock as you journal trades — win rate, expectancy, drawdown and the emotion patterns that cost you money."
      />
    );
  }

  return (
    <div className="space-y-5">
      {/* Metric cards */}
      <div className="grid gap-4 grid-cols-2 xl:grid-cols-4">
        <StatCard label="Win rate" value={fmtPct(stats.winRate)} sub={`${stats.wins}W / ${stats.losses}L of ${stats.totalClosed}`} />
        <StatCard
          label="Profit factor"
          value={isFinite(stats.profitFactor) ? fmtNum(stats.profitFactor, 2) : "∞"}
          sub={`Avg win ${fmtMoney(stats.avgWin, currency)}`}
        />
        <StatCard
          label="Expectancy / trade"
          value={fmtMoney(stats.expectancyDollar, currency)}
          valueClass={pnlColor(stats.expectancyDollar)}
          sub={`${fmtR(stats.expectancyR)} per trade`}
        />
        <StatCard
          label="Max drawdown"
          value={fmtMoney(-stats.maxDrawdown, currency)}
          valueClass="text-red-400"
          sub={fmtPct(stats.maxDrawdownPct) + " from peak"}
        />
        <StatCard label="Avg win" value={fmtMoney(stats.avgWin, currency)} valueClass="text-emerald-400" sub={`Avg loss ${fmtMoney(-stats.avgLoss, currency)}`} />
        <StatCard label="Best / worst" value={`${fmtMoney(stats.bestTrade, currency)} / ${fmtMoney(stats.worstTrade, currency)}`} sub={`${fmtR(stats.bestR)} / ${fmtR(stats.worstR)}`} />
        <StatCard label="Streaks" value={`${stats.maxConsecWins}W · ${stats.maxConsecLosses}L`} sub="Max consecutive wins / losses" />
        <StatCard
          label="Avg hold · fees"
          value={fmtDuration(stats.avgHoldMinutes)}
          sub={`${fmtMoney(stats.totalFees, currency)} total fees + funding`}
        />
      </div>

      {/* Equity + daily pnl */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="bg-card/60">
          <CardHeader className="pb-0">
            <CardTitle className="text-sm font-medium text-muted-foreground">Equity curve ({stats.totalClosed} closed trades)</CardTitle>
          </CardHeader>
          <CardContent className="pt-3">
            {eq.length < 2 ? (
              <p className="py-10 text-center text-sm text-muted-foreground">Not enough closed trades yet.</p>
            ) : (
              <ResponsiveContainer width="100%" height={230}>
                <AreaChart data={eq} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="eqFillA" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#10b981" stopOpacity={0.35} />
                      <stop offset="100%" stopColor="#10b981" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                  <XAxis dataKey="idx" tick={AXIS} axisLine={false} tickLine={false} />
                  <YAxis tick={AXIS} axisLine={false} tickLine={false} width={60} domain={["auto", "auto"]} tickFormatter={(v: number) => fmtNum(v, 0)} />
                  <ReTooltip contentStyle={TOOLTIP_STYLE} formatter={(value: number) => [fmtMoney(value, currency), "Equity"]} labelFormatter={() => "Trade #"} />
                  <Area type="monotone" dataKey="equity" stroke="#10b981" strokeWidth={2} fill="url(#eqFillA)" />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card className="bg-card/60">
          <CardHeader className="pb-0">
            <CardTitle className="text-sm font-medium text-muted-foreground">PnL by day (last 30 active days)</CardTitle>
          </CardHeader>
          <CardContent className="pt-3">
            {daily.length === 0 ? (
              <p className="py-10 text-center text-sm text-muted-foreground">No closed trades yet.</p>
            ) : (
              <ResponsiveContainer width="100%" height={230}>
                <BarChart data={daily} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                  <XAxis dataKey="day" tick={{ ...AXIS, fontSize: 9 }} axisLine={false} tickLine={false} />
                  <YAxis tick={AXIS} axisLine={false} tickLine={false} width={56} tickFormatter={(v: number) => fmtNum(v, 0)} />
                  <ReTooltip contentStyle={TOOLTIP_STYLE} cursor={{ fill: "var(--accent)", opacity: 0.4 }} formatter={(value: number) => [fmtMoney(value, currency), "Day PnL"]} />
                  <Bar dataKey="pnl" radius={[3, 3, 0, 0]}>
                    {daily.map((d, i) => (
                      <Cell key={i} fill={d.pnl >= 0 ? "#10b981" : "#ef4444"} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Performance breakdowns */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="bg-card/60">
          <CardHeader className="pb-0">
            <CardTitle className="text-sm font-medium text-muted-foreground">By strategy</CardTitle>
          </CardHeader>
          <CardContent className="pt-3">
            <PnlBars data={byStrategy} />
          </CardContent>
        </Card>
        <Card className="bg-card/60">
          <CardHeader className="pb-0">
            <CardTitle className="text-sm font-medium text-muted-foreground">By symbol</CardTitle>
          </CardHeader>
          <CardContent className="pt-3">
            <PnlBars data={bySymbol} />
          </CardContent>
        </Card>
        <Card className="bg-card/60">
          <CardHeader className="pb-0">
            <CardTitle className="text-sm font-medium text-muted-foreground">By entry emotion</CardTitle>
          </CardHeader>
          <CardContent className="pt-3">
            {byEmotion.length ? <PnlBars data={byEmotion} /> : <p className="py-8 text-center text-sm text-muted-foreground">Tag emotions when opening trades to see this chart.</p>}
          </CardContent>
        </Card>
        <Card className="bg-card/60">
          <CardHeader className="pb-0">
            <CardTitle className="text-sm font-medium text-muted-foreground">Cost of mistakes</CardTitle>
          </CardHeader>
          <CardContent className="pt-3">
            {byMistake.length ? <PnlBars data={byMistake} /> : <p className="py-8 text-center text-sm text-muted-foreground">No mistakes tagged — either you are disciplined or not reviewing honestly. 😄</p>}
          </CardContent>
        </Card>
        <Card className="bg-card/60">
          <CardHeader className="pb-0">
            <CardTitle className="text-sm font-medium text-muted-foreground">R-multiple distribution</CardTitle>
          </CardHeader>
          <CardContent className="pt-3">
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={rDist} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                <XAxis dataKey="bucket" tick={AXIS} axisLine={false} tickLine={false} />
                <YAxis tick={AXIS} axisLine={false} tickLine={false} width={30} allowDecimals={false} />
                <ReTooltip contentStyle={TOOLTIP_STYLE} cursor={{ fill: "var(--accent)", opacity: 0.4 }} formatter={(value: number) => [`${value} trades`, "Count"]} />
                <Bar dataKey="count" radius={[4, 4, 0, 0]} fill="#a1a1aa" maxBarSize={42} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
        <Card className="bg-card/60">
          <CardHeader className="pb-0">
            <CardTitle className="text-sm font-medium text-muted-foreground">Planned R:R vs realized R</CardTitle>
          </CardHeader>
          <CardContent className="pt-3">
            {scatter.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">Set take-profits on trades to compare planned vs realized.</p>
            ) : (
              <ResponsiveContainer width="100%" height={200}>
                <ScatterChart margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                  <XAxis type="number" dataKey="planned" name="Planned" tick={AXIS} axisLine={false} tickLine={false} tickFormatter={(v: number) => `${v}R`} />
                  <YAxis type="number" dataKey="realized" name="Realized" tick={AXIS} axisLine={false} tickLine={false} width={40} tickFormatter={(v: number) => `${v}R`} />
                  <ZAxis range={[40, 41]} />
                  <ReTooltip contentStyle={TOOLTIP_STYLE} formatter={(value: number, name: string) => [`${fmtNum(value, 2)}R`, name]} />
                  <Scatter data={scatter}>
                    {scatter.map((d, i) => (
                      <Cell key={i} fill={d.realized >= 0 ? "#10b981" : "#ef4444"} />
                    ))}
                  </Scatter>
                </ScatterChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Extra rows */}
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="bg-card/60">
          <CardHeader className="pb-0">
            <CardTitle className="text-sm font-medium text-muted-foreground">By weekday (close date)</CardTitle>
          </CardHeader>
          <CardContent className="pt-3">
            <PnlBars data={byWeekday} height={180} />
          </CardContent>
        </Card>
        <Card className="bg-card/60">
          <CardHeader className="pb-0">
            <CardTitle className="text-sm font-medium text-muted-foreground">By confidence (1-10)</CardTitle>
          </CardHeader>
          <CardContent className="pt-3">
            {byConfidence.length ? <PnlBars data={byConfidence} height={180} /> : <p className="py-8 text-center text-sm text-muted-foreground">Rate your confidence when opening trades.</p>}
          </CardContent>
        </Card>
        <Card className="bg-card/60">
          <CardHeader className="pb-0">
            <CardTitle className="text-sm font-medium text-muted-foreground">Direction & timeframe</CardTitle>
          </CardHeader>
          <CardContent className="pt-3 space-y-1">
            {byDirection.map((g) => (
              <div key={g.key} className="flex items-center justify-between py-1 text-sm">
                <span>{g.key}</span>
                <span className="font-mono text-xs text-muted-foreground">
                  {g.count} trades · {fmtNum(g.winRate, 0)}% WR
                </span>
                <span className={`w-24 text-right font-mono text-sm ${pnlColor(g.totalPnl)}`}>{fmtMoney(g.totalPnl, currency)}</span>
              </div>
            ))}
            {byTimeframe.filter((g) => g.key).map((g) => (
              <div key={g.key} className="flex items-center justify-between py-1 text-sm">
                <span>{g.key}</span>
                <span className="font-mono text-xs text-muted-foreground">
                  {g.count} trades · {fmtNum(g.winRate, 0)}% WR
                </span>
                <span className={`w-24 text-right font-mono text-sm ${pnlColor(g.totalPnl)}`}>{fmtMoney(g.totalPnl, currency)}</span>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
