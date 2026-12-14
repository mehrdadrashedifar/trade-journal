"use client";

import { useMemo, useState } from "react";
import { useJournal } from "./store";
import { computeDerived } from "./derive";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { FieldLabel, StatCard } from "./ui-bits";
import { saveDailyLog, saveReview, deleteReview } from "@/actions/settings-actions";
import { overallStats, type TradeLike } from "@/lib/stats";
import { fmtDate, fmtMoney, fmtNum, fmtR, pnlColor } from "@/lib/format";
import { toast } from "sonner";
import { Loader2, Trash2, NotebookPen, CalendarRange } from "lucide-react";

const num = (s: string) => {
  const v = parseFloat(s.replace(",", "."));
  return isFinite(v) ? v : 0;
};

function todayStr() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function DailyLogTab() {
  const { data, refresh } = useJournal();
  const [date, setDate] = useState(todayStr());
  const [sleepHours, setSleepHours] = useState("7");
  const [mood, setMood] = useState(7);
  const [stress, setStress] = useState(4);
  const [focus, setFocus] = useState(7);
  const [planForDay, setPlanForDay] = useState("");
  const [reviewOfDay, setReviewOfDay] = useState("");
  const [followedRules, setFollowedRules] = useState(true);
  const [saving, setSaving] = useState(false);

  const existing = useMemo(
    () => data?.dailyLogs.find((l) => new Date(l.date).toDateString() === new Date(`${date}T00:00:00`).toDateString()),
    [data?.dailyLogs, date]
  );

  function loadExisting() {
    if (!existing) return;
    setSleepHours(String(existing.sleepHours ?? 7));
    setMood(existing.mood ?? 7);
    setStress(existing.stress ?? 4);
    setFocus(existing.focus ?? 7);
    setPlanForDay(existing.planForDay ?? "");
    setReviewOfDay(existing.reviewOfDay ?? "");
    setFollowedRules(existing.followedRules ?? true);
  }

  async function save() {
    setSaving(true);
    try {
      const res = await saveDailyLog({
        date,
        sleepHours: num(sleepHours) || null,
        mood,
        stress,
        focus,
        planForDay: planForDay || null,
        reviewOfDay: reviewOfDay || null,
        followedRules,
      });
      if (!res.ok) throw new Error(res.error);
      toast.success("Daily log saved");
      await refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to save");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <Card className="bg-card/60">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <NotebookPen className="h-4 w-4 text-muted-foreground" /> Daily log
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <FieldLabel>Date</FieldLabel>
              <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="font-mono" />
            </div>
            <div>
              <FieldLabel>Sleep hours</FieldLabel>
              <Input type="number" inputMode="decimal" step="0.5" value={sleepHours} onChange={(e) => setSleepHours(e.target.value)} className="font-mono" />
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <FieldLabel hint={`${mood}/10`}>Mood</FieldLabel>
              <Slider min={1} max={10} value={[mood]} onValueChange={([v]) => setMood(v)} />
            </div>
            <div>
              <FieldLabel hint={`${stress}/10`}>Stress</FieldLabel>
              <Slider min={1} max={10} value={[stress]} onValueChange={([v]) => setStress(v)} />
            </div>
            <div>
              <FieldLabel hint={`${focus}/10`}>Focus</FieldLabel>
              <Slider min={1} max={10} value={[focus]} onValueChange={([v]) => setFocus(v)} />
            </div>
          </div>
          <div>
            <FieldLabel>Plan for the day</FieldLabel>
            <Textarea rows={2} placeholder="Which setups am I allowed to take today?" value={planForDay} onChange={(e) => setPlanForDay(e.target.value)} />
          </div>
          <div>
            <FieldLabel>Review of the day</FieldLabel>
            <Textarea rows={2} placeholder="How did I actually trade?" value={reviewOfDay} onChange={(e) => setReviewOfDay(e.target.value)} />
          </div>
          <div className="flex items-center justify-between rounded-lg border border-border/60 p-3">
            <span className="text-sm">I followed my rules today</span>
            <Switch checked={followedRules} onCheckedChange={setFollowedRules} />
          </div>
          <div className="flex gap-2">
            <Button onClick={save} disabled={saving} className="flex-1">
              {saving && <Loader2 className="h-4 w-4 animate-spin" />} {existing ? "Update log" : "Save log"}
            </Button>
            {existing && (
              <Button variant="outline" onClick={loadExisting}>
                Load saved
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      <Card className="bg-card/60">
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Recent logs</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="max-h-[420px] space-y-2 overflow-y-auto">
            {(data?.dailyLogs ?? []).length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                No daily logs yet. Mood, sleep and stress correlate with your results — track them.
              </p>
            ) : (
              data!.dailyLogs.map((l) => (
                <div key={l.id} className="rounded-lg border border-border/60 p-3 text-sm">
                  <div className="flex items-center gap-2">
                    <span className="font-medium">{fmtDate(l.date)}</span>
                    {l.followedRules === true && (
                      <span className="rounded-full bg-emerald-500/10 border border-emerald-500/30 px-2 py-0.5 text-[11px] text-emerald-400">rules followed</span>
                    )}
                    {l.followedRules === false && (
                      <span className="rounded-full bg-red-500/10 border border-red-500/30 px-2 py-0.5 text-[11px] text-red-400">broke rules</span>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Sleep {l.sleepHours ?? "—"}h · Mood {l.mood ?? "—"}/10 · Stress {l.stress ?? "—"}/10 · Focus {l.focus ?? "—"}/10
                  </p>
                  {l.planForDay && <p className="mt-1 text-xs">Plan: {l.planForDay}</p>}
                  {l.reviewOfDay && <p className="mt-0.5 text-xs text-muted-foreground">Review: {l.reviewOfDay}</p>}
                </div>
              ))
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function WeeklyMonthlyTab() {
  const { data, refresh } = useJournal();
  const derived = useMemo(() => (data ? computeDerived(data) : null), [data]);
  const [type, setType] = useState<"WEEKLY" | "MONTHLY">("WEEKLY");
  const [wentWell, setWentWell] = useState("");
  const [wentBadly, setWentBadly] = useState("");
  const [patterns, setPatterns] = useState("");
  const [actionPlan, setActionPlan] = useState("");
  const [saving, setSaving] = useState(false);

  const periodStart = new Date();
  if (type === "WEEKLY") periodStart.setDate(periodStart.getDate() - 7);
  else periodStart.setMonth(periodStart.getMonth() - 1);

  const periodStats = useMemo(() => {
    if (!data) return null;
    const trades = (data.trades.filter(
      (t) => t.status === "CLOSED" && new Date(t.closedAt as unknown as string) >= periodStart
    ) as unknown) as TradeLike[];
    return overallStats(trades, data.settings?.startingBalance ?? 0);
  }, [data, type]);

  async function submit() {
    setSaving(true);
    try {
      const res = await saveReview({
        type,
        periodStart: periodStart.toISOString(),
        periodEnd: new Date().toISOString(),
        wentWell: wentWell || null,
        wentBadly: wentBadly || null,
        patterns: patterns || null,
        actionPlan: actionPlan || null,
      });
      if (!res.ok) throw new Error(res.error);
      toast.success("Review saved");
      setWentWell("");
      setWentBadly("");
      setPatterns("");
      setActionPlan("");
      await refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to save");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <Card className="bg-card/60">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <CalendarRange className="h-4 w-4 text-muted-foreground" /> Period review
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <Tabs value={type} onValueChange={(v) => setType(v as "WEEKLY" | "MONTHLY")}>
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="WEEKLY">Weekly</TabsTrigger>
              <TabsTrigger value="MONTHLY">Monthly</TabsTrigger>
            </TabsList>
          </Tabs>
          <p className="text-xs text-muted-foreground">
            Period: last {type === "WEEKLY" ? "7 days" : "30 days"} ({fmtDate(periodStart)} → today)
          </p>
          <div>
            <FieldLabel>What went well?</FieldLabel>
            <Textarea rows={2} value={wentWell} onChange={(e) => setWentWell(e.target.value)} />
          </div>
          <div>
            <FieldLabel>What went badly?</FieldLabel>
            <Textarea rows={2} value={wentBadly} onChange={(e) => setWentBadly(e.target.value)} />
          </div>
          <div>
            <FieldLabel>Repeated patterns / mistakes</FieldLabel>
            <Textarea rows={2} value={patterns} onChange={(e) => setPatterns(e.target.value)} />
          </div>
          <div>
            <FieldLabel>Action plan for next period</FieldLabel>
            <Textarea rows={2} value={actionPlan} onChange={(e) => setActionPlan(e.target.value)} />
          </div>
          <Button onClick={submit} disabled={saving} className="w-full">
            {saving && <Loader2 className="h-4 w-4 animate-spin" />} Save review
          </Button>
        </CardContent>
      </Card>

      <div className="space-y-5">
        <div className="grid grid-cols-2 gap-3">
          <StatCard
            label={`PnL ${type === "WEEKLY" ? "7d" : "30d"}`}
            value={periodStats ? fmtMoney(periodStats.totalPnl, data?.settings?.currency) : "—"}
            valueClass={pnlColor(periodStats?.totalPnl)}
          />
          <StatCard label="Trades" value={periodStats?.totalClosed ?? 0} sub={periodStats ? `${fmtNum(periodStats.winRate, 0)}% win rate` : ""} />
          <StatCard label="Avg R" value={periodStats ? fmtR(periodStats.avgR) : "—"} valueClass={pnlColor(periodStats?.avgR)} />
          <StatCard label="Max DD" value={periodStats ? fmtMoney(-periodStats.maxDrawdown, data?.settings?.currency) : "—"} valueClass="text-red-400" />
        </div>

        <Card className="bg-card/60">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Past reviews</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="max-h-80 space-y-2 overflow-y-auto">
              {(data?.reviews ?? []).length === 0 ? (
                <p className="py-8 text-center text-sm text-muted-foreground">No reviews yet — this is where discipline compounds.</p>
              ) : (
                data!.reviews.map((r) => (
                  <div key={r.id} className="group rounded-lg border border-border/60 p-3 text-sm">
                    <div className="flex items-center gap-2">
                      <span className="rounded-full bg-secondary px-2 py-0.5 text-[11px] text-secondary-foreground">{r.type}</span>
                      <span className="text-xs text-muted-foreground">
                        {fmtDate(r.periodStart)} → {fmtDate(r.periodEnd)}
                      </span>
                      <Button
                        size="icon"
                        variant="ghost"
                        className="ml-auto h-7 w-7 opacity-0 transition-opacity group-hover:opacity-100 hover:text-red-400"
                        onClick={async () => {
                          await deleteReview(r.id);
                          await refresh();
                        }}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                    {r.wentWell && <p className="mt-1.5 text-xs"><span className="text-emerald-400">✓</span> {r.wentWell}</p>}
                    {r.wentBadly && <p className="mt-0.5 text-xs"><span className="text-red-400">✗</span> {r.wentBadly}</p>}
                    {r.patterns && <p className="mt-0.5 text-xs text-muted-foreground">Patterns: {r.patterns}</p>}
                    {r.actionPlan && <p className="mt-0.5 text-xs text-amber-400">Next: {r.actionPlan}</p>}
                  </div>
                ))
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export function ReviewView() {
  return (
    <Tabs defaultValue="daily" className="w-full">
      <TabsList>
        <TabsTrigger value="daily">Daily log</TabsTrigger>
        <TabsTrigger value="period">Weekly / monthly</TabsTrigger>
      </TabsList>
      <TabsContent value="daily" className="mt-4">
        <DailyLogTab />
      </TabsContent>
      <TabsContent value="period" className="mt-4">
        <WeeklyMonthlyTab />
      </TabsContent>
    </Tabs>
  );
}
