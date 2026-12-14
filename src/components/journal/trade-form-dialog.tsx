"use client";

import { useEffect, useMemo, useState } from "react";
import { useJournal } from "./store";
import { computeDerived } from "./derive";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { WarningBanner, FieldLabel, EmotionChip, MetricRow } from "./ui-bits";
import { calculatePosition, plannedRR, type SizeInput } from "@/lib/calc";
import { fmtMoney, fmtNum, fmtPrice, fmtQty } from "@/lib/format";
import {
  EMOTIONS,
  TIMEFRAMES,
  MARKET_TRENDS,
  TREND_LABEL,
  MARGIN_MODES,
  ORDER_TYPES,
  FIXED_CHECKLIST,
} from "@/lib/constants";
import { createTrade, updateTrade } from "@/actions/trade-actions";
import { toast } from "sonner";
import { Loader2, Wand2 } from "lucide-react";

const num = (s: string): number => {
  const v = parseFloat(s.replace(",", "."));
  return isFinite(v) ? v : 0;
};

interface FormState {
  symbol: string;
  exchange: string;
  marketType: "SPOT" | "FUTURES";
  direction: "LONG" | "SHORT";
  strategyId: string;
  timeframe: string;
  marketTrend: string;
  entryPrice: string;
  stopLoss: string;
  takeProfit1: string;
  takeProfit2: string;
  takeProfit3: string;
  leverage: string;
  marginMode: string;
  orderType: string;
  riskMode: "pct" | "amount";
  riskPct: string;
  riskAmount: string;
  thesis: string;
  invalidation: string;
  tagIds: number[];
  emotionBeforeTag: string;
  emotionBefore: number;
  checklist: boolean[];
  notes: string;
}

function initialState(): FormState {
  return {
    symbol: "",
    exchange: "Bybit",
    marketType: "FUTURES",
    direction: "LONG",
    strategyId: "none",
    timeframe: "1h",
    marketTrend: "UPTREND",
    entryPrice: "",
    stopLoss: "",
    takeProfit1: "",
    takeProfit2: "",
    takeProfit3: "",
    leverage: "5",
    marginMode: "ISOLATED",
    orderType: "LIMIT",
    riskMode: "pct",
    riskPct: "",
    riskAmount: "",
    thesis: "",
    invalidation: "",
    tagIds: [],
    emotionBeforeTag: "",
    emotionBefore: 7,
    checklist: [],
    notes: "",
  };
}

export function TradeFormDialog() {
  const { tradeFormOpen, closeTradeForm, editTradeId, prefill, data, refresh } = useJournal();
  const [form, setForm] = useState<FormState>(initialState);
  const [saving, setSaving] = useState(false);
  const [overrideArmed, setOverrideArmed] = useState(false);

  const settings = data?.settings ?? null;
  const derived = useMemo(() => (data ? computeDerived(data) : null), [data]);

  // Initialize when opening
  useEffect(() => {
    if (!tradeFormOpen) return;
    setOverrideArmed(false);
    if (editTradeId && data) {
      const t = data.trades.find((x) => x.id === editTradeId);
      if (t) {
        setForm({
          symbol: t.symbol,
          exchange: t.exchange,
          marketType: t.marketType as "SPOT" | "FUTURES",
          direction: t.direction as "LONG" | "SHORT",
          strategyId: t.strategyId ? String(t.strategyId) : "none",
          timeframe: t.timeframe ?? "1h",
          marketTrend: t.marketTrend ?? "UPTREND",
          entryPrice: String(t.entryPrice),
          stopLoss: String(t.stopLoss),
          takeProfit1: t.takeProfit1 ? String(t.takeProfit1) : "",
          takeProfit2: t.takeProfit2 ? String(t.takeProfit2) : "",
          takeProfit3: t.takeProfit3 ? String(t.takeProfit3) : "",
          leverage: String(t.leverage),
          marginMode: t.marginMode ?? "ISOLATED",
          orderType: t.orderType ?? "LIMIT",
          riskMode: "amount",
          riskPct: t.riskPct ? String(t.riskPct) : String(settings?.riskPerTradePct ?? 1),
          riskAmount: String(t.riskAmount),
          thesis: t.thesis ?? "",
          invalidation: t.invalidation ?? "",
          tagIds: t.tags.map((tt) => tt.tagId),
          emotionBeforeTag: t.emotionBeforeTag ?? "",
          emotionBefore: t.emotionBefore ?? 7,
          checklist: [],
          notes: t.notes ?? "",
        });
      }
    } else {
      const base = initialState();
      base.riskPct = String(settings?.riskPerTradePct ?? 1);
      if (prefill) {
        if (prefill.entry) base.entryPrice = String(prefill.entry);
        if (prefill.stopLoss) base.stopLoss = String(prefill.stopLoss);
        if (prefill.takeProfit1) base.takeProfit1 = String(prefill.takeProfit1);
        if (prefill.takeProfit2) base.takeProfit2 = String(prefill.takeProfit2);
        if (prefill.takeProfit3) base.takeProfit3 = String(prefill.takeProfit3);
        if (prefill.direction) base.direction = prefill.direction;
        if (prefill.leverage) base.leverage = String(prefill.leverage);
        if (prefill.riskAmount) {
          base.riskMode = "amount";
          base.riskAmount = String(prefill.riskAmount);
        }
      }
      setForm(base);
    }
  }, [tradeFormOpen, editTradeId]);

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  const strategy = data?.strategies.find((s) => String(s.id) === form.strategyId) ?? null;

  const checklistItems = useMemo(() => {
    const rules = (strategy?.rules ?? "")
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean);
    return [...FIXED_CHECKLIST, ...rules];
  }, [strategy]);

  useEffect(() => {
    setForm((f) => ({ ...f, checklist: new Array(checklistItems.length).fill(false) }));
  }, [strategy?.id]);

  // ---- Live position calculator ----
  const calc = useMemo(() => {
    const balance = derived?.balance ?? 0;
    const entry = num(form.entryPrice);
    const sl = num(form.stopLoss);
    if (!entry || !sl) return null;
    const input: SizeInput = {
      balance,
      direction: form.direction,
      entry,
      stopLoss: sl,
      takeProfits: [num(form.takeProfit1), num(form.takeProfit2), num(form.takeProfit3)].filter(Boolean),
      leverage: form.marketType === "FUTURES" ? Math.max(1, num(form.leverage)) : 1,
      feePct: settings?.defaultTakerFeePct ?? 0.055,
      maintenanceMarginPct: settings?.maintenanceMarginPct ?? 0.5,
    };
    if (form.riskMode === "pct") {
      input.riskPct = num(form.riskPct) || (settings?.riskPerTradePct ?? 1);
    } else {
      input.riskAmount = num(form.riskAmount);
    }
    return calculatePosition(input);
  }, [form, derived?.balance, settings]);

  const plannedRRVal = useMemo(() => {
    const entry = num(form.entryPrice);
    const sl = num(form.stopLoss);
    const tp1 = num(form.takeProfit1);
    if (!entry || !sl || !tp1) return null;
    return plannedRR(form.direction, entry, tp1, sl);
  }, [form]);

  // ---- Warnings ----
  const warnings = useMemo(() => {
    const w: { level: "danger" | "warning"; text: string }[] = [];
    if (calc) {
      for (const text of calc.warnings) w.push({ level: "danger", text });
    }
    if (settings && plannedRRVal !== null && plannedRRVal < settings.minRR)
      w.push({
        level: "warning",
        text: `R:R ${fmtNum(plannedRRVal, 2)} is below your minimum ${settings.minRR}.`,
      });
    if (settings && form.marketType === "FUTURES" && num(form.leverage) > settings.maxLeverage)
      w.push({
        level: "warning",
        text: `Leverage ${fmtNum(num(form.leverage), 0)}x exceeds your max ${settings.maxLeverage}x.`,
      });
    if (derived && settings && calc) {
      const newOpenRiskPct =
        derived.balance > 0
          ? ((derived.openRisk + calc.riskAmount) / derived.balance) * 100
          : 0;
      if (newOpenRiskPct > settings.maxOpenRiskPct)
        w.push({
          level: "warning",
          text: `Total open risk would be ${fmtNum(newOpenRiskPct, 1)}% (max ${settings.maxOpenRiskPct}%).`,
        });
      if (derived.openTrades.length + 1 > settings.maxOpenTrades)
        w.push({
          level: "warning",
          text: `You already have ${derived.openTrades.length} open trades (max ${settings.maxOpenTrades}).`,
        });
    }
    return w;
  }, [calc, plannedRRVal, settings, derived, form.leverage, form.marketType]);

  const dailyLocked =
    !!derived && derived.dailyLossMax > 0 && derived.todayPnl <= -derived.dailyLossMax;

  const checklistPassed =
    checklistItems.length > 0 && form.checklist.every(Boolean) && form.checklist.length > 0;

  const symbols = Array.from(
    new Set((data?.trades ?? []).map((t) => t.symbol).filter(Boolean))
  ).sort();

  async function save(status: "PLANNED" | "OPEN") {
    const entry = num(form.entryPrice);
    const sl = num(form.stopLoss);
    if (!form.symbol.trim()) return toast.error("Symbol is required");
    if (!entry) return toast.error("Entry price is required");
    if (!sl) return toast.error("Stop loss is mandatory — the app refuses trades without SL");
    if (form.direction === "LONG" && sl >= entry)
      return toast.error("For a LONG, stop loss must be below entry");
    if (form.direction === "SHORT" && sl <= entry)
      return toast.error("For a SHORT, stop loss must be above entry");
    if (!calc || calc.quantity <= 0) return toast.error("Invalid position size — check inputs");

    if (dailyLocked && status === "OPEN" && !overrideArmed) {
      setOverrideArmed(true);
      return toast.warning("Daily loss limit reached — click again to override the lock");
    }

    setSaving(true);
    try {
      const payload = {
        symbol: form.symbol.trim().toUpperCase(),
        exchange: form.exchange,
        marketType: form.marketType,
        direction: form.direction,
        strategyId: form.strategyId !== "none" ? Number(form.strategyId) : null,
        timeframe: form.timeframe,
        marketTrend: form.marketTrend,
        entryPrice: entry,
        stopLoss: sl,
        takeProfit1: num(form.takeProfit1) || null,
        takeProfit2: num(form.takeProfit2) || null,
        takeProfit3: num(form.takeProfit3) || null,
        quantity: calc.quantity,
        leverage: form.marketType === "FUTURES" ? Math.max(1, num(form.leverage)) : 1,
        marginMode: form.marginMode,
        orderType: form.orderType,
        liqPrice: form.marketType === "FUTURES" && num(form.leverage) > 1 ? calc.liquidationPrice : null,
        riskAmount: calc.riskAmount,
        riskPct: derived && derived.balance > 0 ? (calc.riskAmount / derived.balance) * 100 : null,
        thesis: form.thesis || null,
        invalidation: form.invalidation || null,
        tagIds: form.tagIds,
        status,
        emotionBefore: form.emotionBefore,
        emotionBeforeTag: form.emotionBeforeTag || null,
        checklistPassed: form.checklist.length ? checklistPassed : null,
        notes: form.notes || null,
      };
      const res = editTradeId
        ? await updateTrade(editTradeId, payload)
        : await createTrade(payload);
      if (!res.ok) throw new Error(res.error);
      toast.success(editTradeId ? "Trade updated" : status === "OPEN" ? "Trade opened" : "Trade saved as planned");
      await refresh();
      closeTradeForm();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to save trade");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={tradeFormOpen} onOpenChange={(o) => !o && closeTradeForm()}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{editTradeId ? "Edit trade" : "New trade"}</DialogTitle>
          <DialogDescription>
            Plan the trade before you take it. Stop loss and risk are mandatory.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6">
          {/* ---- Setup ---- */}
          <section className="space-y-3">
            <h3 className="text-sm font-semibold">1 · Setup</h3>
            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <FieldLabel>Symbol *</FieldLabel>
                <Input
                  list="symbol-options"
                  placeholder="BTCUSDT"
                  value={form.symbol}
                  onChange={(e) => set("symbol", e.target.value.toUpperCase())}
                  className="font-mono"
                />
                <datalist id="symbol-options">
                  {symbols.map((s) => (
                    <option key={s} value={s} />
                  ))}
                </datalist>
              </div>
              <div>
                <FieldLabel>Direction *</FieldLabel>
                <div className="grid grid-cols-2 gap-2">
                  {(["LONG", "SHORT"] as const).map((d) => (
                    <Button
                      key={d}
                      type="button"
                      variant={form.direction === d ? "default" : "outline"}
                      className={
                        form.direction === d
                          ? d === "LONG"
                            ? "bg-emerald-600 hover:bg-emerald-700"
                            : "bg-red-600 hover:bg-red-700"
                          : ""
                      }
                      onClick={() => set("direction", d)}
                    >
                      {d}
                    </Button>
                  ))}
                </div>
              </div>
              <div>
                <FieldLabel>Market</FieldLabel>
                <Select value={form.marketType} onValueChange={(v) => set("marketType", v as "SPOT" | "FUTURES")}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="FUTURES">Futures</SelectItem>
                    <SelectItem value="SPOT">Spot</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-4">
              <div>
                <FieldLabel>Strategy</FieldLabel>
                <Select value={form.strategyId} onValueChange={(v) => set("strategyId", v)}>
                  <SelectTrigger><SelectValue placeholder="None" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">No strategy</SelectItem>
                    {(data?.strategies ?? []).map((s) => (
                      <SelectItem key={s.id} value={String(s.id)}>{s.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <FieldLabel>Timeframe</FieldLabel>
                <Select value={form.timeframe} onValueChange={(v) => set("timeframe", v)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {TIMEFRAMES.map((tf) => (
                      <SelectItem key={tf} value={tf}>{tf}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <FieldLabel>HTF Trend</FieldLabel>
                <Select value={form.marketTrend} onValueChange={(v) => set("marketTrend", v)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {MARKET_TRENDS.map((t) => (
                      <SelectItem key={t} value={t}>{TREND_LABEL[t]}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <FieldLabel>Exchange</FieldLabel>
                <Input value={form.exchange} onChange={(e) => set("exchange", e.target.value)} />
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <FieldLabel hint="Why this trade?">Thesis</FieldLabel>
                <Textarea
                  rows={2}
                  placeholder="HTF trend continuation, entry on retest of breakout level…"
                  value={form.thesis}
                  onChange={(e) => set("thesis", e.target.value)}
                />
              </div>
              <div>
                <FieldLabel hint="What proves you wrong?">Invalidation</FieldLabel>
                <Textarea
                  rows={2}
                  placeholder="4h close below the demand zone…"
                  value={form.invalidation}
                  onChange={(e) => set("invalidation", e.target.value)}
                />
              </div>
            </div>
            {data && data.tags.length > 0 && (
              <div>
                <FieldLabel>Tags</FieldLabel>
                <div className="flex flex-wrap gap-1.5">
                  {data.tags.map((tag) => (
                    <button
                      key={tag.id}
                      type="button"
                      onClick={() =>
                        set(
                          "tagIds",
                          form.tagIds.includes(tag.id)
                            ? form.tagIds.filter((x) => x !== tag.id)
                            : [...form.tagIds, tag.id]
                        )
                      }
                    >
                      <Badge
                        variant="outline"
                        className={
                          form.tagIds.includes(tag.id)
                            ? "border-primary bg-primary/15 text-primary"
                            : "text-muted-foreground"
                        }
                      >
                        {tag.name}
                      </Badge>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </section>

          <Separator />

          {/* ---- Risk / calculator ---- */}
          <section className="space-y-3">
            <h3 className="text-sm font-semibold">2 · Risk & position size</h3>
            <div className="grid gap-3 sm:grid-cols-4">
              <div>
                <FieldLabel>Entry price *</FieldLabel>
                <Input
                  type="number"
                  inputMode="decimal"
                  placeholder="65000"
                  value={form.entryPrice}
                  onChange={(e) => set("entryPrice", e.target.value)}
                  className="font-mono"
                />
              </div>
              <div>
                <FieldLabel>Stop loss *</FieldLabel>
                <Input
                  type="number"
                  inputMode="decimal"
                  placeholder="64000"
                  value={form.stopLoss}
                  onChange={(e) => set("stopLoss", e.target.value)}
                  className="font-mono"
                />
              </div>
              <div>
                <FieldLabel>Take profit 1</FieldLabel>
                <Input
                  type="number"
                  inputMode="decimal"
                  placeholder="68000"
                  value={form.takeProfit1}
                  onChange={(e) => set("takeProfit1", e.target.value)}
                  className="font-mono"
                />
              </div>
              <div>
                <FieldLabel>TP2 / TP3</FieldLabel>
                <div className="flex gap-2">
                  <Input
                    type="number"
                    inputMode="decimal"
                    placeholder="TP2"
                    value={form.takeProfit2}
                    onChange={(e) => set("takeProfit2", e.target.value)}
                    className="font-mono"
                  />
                  <Input
                    type="number"
                    inputMode="decimal"
                    placeholder="TP3"
                    value={form.takeProfit3}
                    onChange={(e) => set("takeProfit3", e.target.value)}
                    className="font-mono"
                  />
                </div>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-4">
              <div>
                <FieldLabel>Risk by</FieldLabel>
                <Select value={form.riskMode} onValueChange={(v) => set("riskMode", v as "pct" | "amount")}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="pct">% of balance</SelectItem>
                    <SelectItem value="amount">$ amount</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              {form.riskMode === "pct" ? (
                <div>
                  <FieldLabel>Risk %</FieldLabel>
                  <Input
                    type="number"
                    inputMode="decimal"
                    value={form.riskPct}
                    onChange={(e) => set("riskPct", e.target.value)}
                    className="font-mono"
                  />
                </div>
              ) : (
                <div>
                  <FieldLabel>Risk $</FieldLabel>
                  <Input
                    type="number"
                    inputMode="decimal"
                    value={form.riskAmount}
                    onChange={(e) => set("riskAmount", e.target.value)}
                    className="font-mono"
                  />
                </div>
              )}
              {form.marketType === "FUTURES" && (
                <>
                  <div>
                    <FieldLabel>Leverage</FieldLabel>
                    <Input
                      type="number"
                      inputMode="decimal"
                      value={form.leverage}
                      onChange={(e) => set("leverage", e.target.value)}
                      className="font-mono"
                    />
                  </div>
                  <div>
                    <FieldLabel>Margin mode</FieldLabel>
                    <Select value={form.marginMode} onValueChange={(v) => set("marginMode", v)}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {MARGIN_MODES.map((m) => (
                          <SelectItem key={m} value={m}>{m}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </>
              )}
              <div>
                <FieldLabel>Order type</FieldLabel>
                <Select value={form.orderType} onValueChange={(v) => set("orderType", v)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {ORDER_TYPES.map((o) => (
                      <SelectItem key={o} value={o}>{o}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Calculator output */}
            {calc && (
              <div className="rounded-lg border border-border/70 bg-card/60 p-4">
                <div className="mb-2 flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                  <Wand2 className="h-3.5 w-3.5" /> Auto-calculated (fee-inclusive)
                </div>
                <div className="grid gap-x-6 sm:grid-cols-2">
                  <div>
                    <MetricRow label="Risk amount" value={fmtMoney(calc.riskAmount, derived?.currency)} />
                    <MetricRow label="Stop distance" value={`${fmtPrice(calc.stopDistance)} (${fmtNum(calc.stopDistancePct, 2)}%)`} />
                    <MetricRow label="Quantity" value={fmtQty(calc.quantity)} valueClass="text-primary" />
                    <MetricRow label="Position value" value={fmtMoney(calc.positionValue, derived?.currency)} />
                    <MetricRow
                      label="Margin required"
                      value={`${fmtMoney(calc.margin, derived?.currency)} (${fmtNum(calc.marginPctOfBalance, 1)}%)`}
                    />
                  </div>
                  <div>
                    <MetricRow label="Est. liquidation" value={fmtPrice(calc.liquidationPrice)} />
                    <MetricRow label="Break-even price" value={fmtPrice(calc.breakEven)} />
                    <MetricRow label="Est. fees (round trip)" value={fmtMoney(calc.estFees, derived?.currency)} />
                    {calc.targets.map((t, i) => (
                      <MetricRow
                        key={i}
                        label={`TP${i + 1} · ${fmtNum(t.rr, 2)}R`}
                        value={`${fmtPrice(t.price)} → ${fmtMoney(t.profit, derived?.currency)}`}
                        valueClass="text-emerald-400"
                      />
                    ))}
                  </div>
                </div>
              </div>
            )}

            {dailyLocked && (
              <WarningBanner
                level="danger"
                text="Daily loss limit reached — trading is locked for today. Save as PLANNED or explicitly override."
              />
            )}
            {warnings.map((w, i) => (
              <WarningBanner key={i} level={w.level} text={w.text} />
            ))}
          </section>

          <Separator />

          {/* ---- Checklist + emotion ---- */}
          <section className="grid gap-6 sm:grid-cols-2">
            <div className="space-y-2">
              <h3 className="text-sm font-semibold">3 · Pre-trade checklist</h3>
              {checklistItems.map((item, i) => (
                <label key={i} className="flex items-start gap-2.5 rounded-md px-1 py-1.5 text-sm cursor-pointer hover:bg-accent/50">
                  <Checkbox
                    className="mt-0.5"
                    checked={form.checklist[i] ?? false}
                    onCheckedChange={(v) =>
                      setForm((f) => {
                        const list = [...f.checklist];
                        while (list.length < checklistItems.length) list.push(false);
                        list[i] = Boolean(v);
                        return { ...f, checklist: list };
                      })
                    }
                  />
                  <span className={form.checklist[i] ? "text-muted-foreground line-through" : ""}>{item}</span>
                </label>
              ))}
              <p className="text-xs text-muted-foreground">
                {form.checklist.filter(Boolean).length}/{checklistItems.length} checked
                {checklistPassed && <span className="ml-1 text-emerald-400">· all clear ✓</span>}
              </p>
            </div>
            <div className="space-y-4">
              <h3 className="text-sm font-semibold">4 · How do you feel?</h3>
              <div>
                <FieldLabel>Emotion before entry</FieldLabel>
                <div className="flex flex-wrap gap-1.5">
                  {EMOTIONS.map((e) => (
                    <EmotionChip
                      key={e}
                      emotion={e}
                      selected={form.emotionBeforeTag === e}
                      onClick={() => set("emotionBeforeTag", form.emotionBeforeTag === e ? "" : e)}
                      compact
                    />
                  ))}
                </div>
              </div>
              <div>
                <FieldLabel hint={`${form.emotionBefore}/10`}>Confidence</FieldLabel>
                <Slider
                  min={1}
                  max={10}
                  step={1}
                  value={[form.emotionBefore]}
                  onValueChange={([v]) => set("emotionBefore", v)}
                  className="max-w-xs"
                />
              </div>
              <div>
                <FieldLabel>Notes (optional)</FieldLabel>
                <Textarea rows={2} value={form.notes} onChange={(e) => set("notes", e.target.value)} />
              </div>
            </div>
          </section>

          {/* ---- Actions ---- */}
          <div className="flex flex-col sm:flex-row gap-2 sm:justify-end border-t border-border/60 pt-4">
            <Button variant="outline" onClick={() => closeTradeForm()} disabled={saving}>
              Cancel
            </Button>
            <Button variant="secondary" onClick={() => save("PLANNED")} disabled={saving}>
              {saving && <Loader2 className="h-4 w-4 animate-spin" />} Save as planned
            </Button>
            <Button
              onClick={() => save("OPEN")}
              disabled={saving || (dailyLocked && !overrideArmed)}
              className="bg-emerald-600 hover:bg-emerald-700"
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              {dailyLocked && !overrideArmed ? "Trading locked — override?" : "Open trade"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
