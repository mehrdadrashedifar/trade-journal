"use client";

import { useMemo, useState } from "react";
import { useJournal } from "./store";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { DirectionBadge, StatusBadge, EmotionChip, ChipSelector, MetricRow, FieldLabel } from "./ui-bits";
import { calculateResult } from "@/lib/calc";
import { fmtMoney, fmtNum, fmtPrice, fmtQty, fmtR, fmtDateTime, fmtDuration, pnlColor } from "@/lib/format";
import { EMOTIONS, EMOTION_EMOJI, SITUATIONS, SITUATION_LABEL, URGES, URGE_LABEL, MISTAKES, MISTAKE_LABEL, EXIT_REASONS } from "@/lib/constants";
import { openPlannedTrade, closeTrade, updateTradeReview, deleteTrade, cancelTrade } from "@/actions/trade-actions";
import { addCheckIn } from "@/actions/checkin-actions";
import { toast } from "sonner";
import { Loader2, MessageSquarePlus, XCircle, Trash2, Rocket, Flag } from "lucide-react";

const num = (s: string) => {
  const v = parseFloat(s.replace(",", "."));
  return isFinite(v) ? v : 0;
};

export function TradeDetailDialog() {
  const { detailTradeId, openDetail, data, refresh, openTradeForm } = useJournal();
  const trade = data?.trades.find((t) => t.id === detailTradeId) ?? null;
  const open = detailTradeId !== null;
  const currency = data?.settings?.currency ?? "USDT";

  // Close form state
  const [closeOpen, setCloseOpen] = useState(false);
  const [exitPrice, setExitPrice] = useState("");
  const [fees, setFees] = useState("");
  const [funding, setFunding] = useState("0");
  const [reason, setReason] = useState("MANUAL");
  const [closing, setClosing] = useState(false);

  // Review state
  const [followedPlan, setFollowedPlan] = useState(true);
  const [setupQuality, setSetupQuality] = useState(3);
  const [executionRating, setExecutionRating] = useState(3);
  const [mistakes, setMistakes] = useState<string[]>([]);
  const [emotionAfterTag, setEmotionAfterTag] = useState("");
  const [lessons, setLessons] = useState("");
  const [savingReview, setSavingReview] = useState(false);

  // Check-in form state
  const [ciOpen, setCiOpen] = useState(false);
  const [ciPhase, setCiPhase] = useState("DURING");
  const [ciEmotion, setCiEmotion] = useState("");
  const [ciIntensity, setCiIntensity] = useState(5);
  const [ciSituations, setCiSituations] = useState<string[]>([]);
  const [ciUrge, setCiUrge] = useState("NONE");
  const [ciAction, setCiAction] = useState("");
  const [ciPrice, setCiPrice] = useState("");
  const [ciNote, setCiNote] = useState("");
  const [ciSaving, setCiSaving] = useState(false);

  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);

  const closePreview = useMemo(() => {
    const t = trade;
    if (!t) return null;
    const exit = num(exitPrice);
    if (!exit) return null;
    return calculateResult({
      direction: t.direction as "LONG" | "SHORT",
      entry: t.entryPrice,
      exit,
      quantity: t.quantity,
      fees: num(fees),
      fundingFees: num(funding),
      riskAmount: t.riskAmount,
      balanceAtOpen: t.balanceAtOpen ?? undefined,
    });
  }, [trade, exitPrice, fees, funding]);

  function initCloseForm() {
    if (!trade) return;
    setExitPrice(String(trade.avgExitPrice ?? ""));
    setFees(String(Math.round(trade.fees * 100) / 100 || 0));
    setFunding("0");
    setReason("MANUAL");
    setCloseOpen(true);
  }

  function initReview() {
    if (!trade) return;
    setFollowedPlan(trade.followedPlan ?? true);
    setSetupQuality(trade.setupQuality ?? 3);
    setExecutionRating(trade.executionRating ?? 3);
    setMistakes((trade.mistakes ?? "").split(",").map((s) => s.trim()).filter(Boolean));
    setEmotionAfterTag(trade.emotionAfterTag ?? "");
    setLessons(trade.lessons ?? "");
  }

  async function handleCloseTrade() {
    if (!trade) return;
    const exit = num(exitPrice);
    if (!exit) return toast.error("Exit price is required");
    setClosing(true);
    try {
      const res = await closeTrade(trade.id, {
        exitPrice: exit,
        fees: num(fees),
        fundingFees: num(funding),
        exitReason: reason,
      });
      if (!res.ok) throw new Error(res.error);
      toast.success("Trade closed — review it below");
      setCloseOpen(false);
      await refresh();
      initReview();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to close");
    } finally {
      setClosing(false);
    }
  }

  async function handleSaveReview() {
    if (!trade) return;
    setSavingReview(true);
    try {
      const res = await updateTradeReview(trade.id, {
        followedPlan,
        setupQuality,
        executionRating,
        mistakes,
        emotionAfterTag: emotionAfterTag || null,
        lessons: lessons || null,
      });
      if (!res.ok) throw new Error(res.error);
      toast.success("Review saved");
      await refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to save review");
    } finally {
      setSavingReview(false);
    }
  }

  async function handleAddCheckIn() {
    if (!trade) return;
    if (!ciEmotion) return toast.error("Pick an emotion");
    setCiSaving(true);
    try {
      const res = await addCheckIn({
        tradeId: trade.id,
        phase: ciPhase,
        emotion: ciEmotion,
        intensity: ciIntensity,
        situation: ciSituations.length ? ciSituations.join(",") : null,
        urge: ciUrge,
        actionTaken: ciAction || null,
        priceAtTime: num(ciPrice) || null,
        note: ciNote || null,
      });
      if (!res.ok) throw new Error(res.error);
      toast.success("Check-in logged");
      setCiOpen(false);
      setCiEmotion("");
      setCiSituations([]);
      setCiUrge("NONE");
      setCiAction("");
      setCiNote("");
      setCiPrice("");
      await refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to add check-in");
    } finally {
      setCiSaving(false);
    }
  }

  async function handleDelete() {
    if (!trade) return;
    setBusy(true);
    try {
      await deleteTrade(trade.id);
      toast.success("Trade deleted");
      setConfirmDelete(false);
      openDetail(null);
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleStatusChange(action: "open" | "cancel") {
    if (!trade) return;
    setBusy(true);
    try {
      const res = action === "open" ? await openPlannedTrade(trade.id) : await cancelTrade(trade.id);
      if (!res.ok) throw new Error(res.error);
      toast.success(action === "open" ? "Trade is now open" : "Trade cancelled");
      await refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !o && openDetail(null)}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        {trade && (
          <>
            <DialogHeader>
              <div className="flex flex-wrap items-center gap-2 pr-6">
                <DialogTitle className="font-mono text-lg">{trade.symbol}</DialogTitle>
                <DirectionBadge direction={trade.direction} />
                <StatusBadge status={trade.status} />
                {trade.leverage > 1 && (
                  <span className="text-xs text-muted-foreground font-mono">{fmtNum(trade.leverage, 0)}x</span>
                )}
                {trade.timeframe && <span className="text-xs text-muted-foreground">{trade.timeframe}</span>}
                {trade.strategy && (
                  <span className="text-xs rounded-full bg-secondary px-2 py-0.5 text-secondary-foreground">
                    {trade.strategy.name}
                  </span>
                )}
              </div>
              <DialogDescription>
                Opened {fmtDateTime(trade.openedAt)}
                {trade.closedAt && ` · Closed ${fmtDateTime(trade.closedAt)} · Held ${fmtDuration((new Date(trade.closedAt).getTime() - new Date(trade.openedAt).getTime()) / 60000)}`}
              </DialogDescription>
            </DialogHeader>

            {/* Plan & execution summary */}
            <div className="grid gap-x-6 gap-y-1 sm:grid-cols-2">
              <div>
                <MetricRow label="Entry price" value={fmtPrice(trade.entryPrice)} />
                <MetricRow label="Stop loss" value={fmtPrice(trade.stopLoss)} valueClass="text-red-400" />
                <MetricRow label="Take profit 1" value={trade.takeProfit1 ? fmtPrice(trade.takeProfit1) : "—"} />
                <MetricRow label="TP2 / TP3" value={`${trade.takeProfit2 ? fmtPrice(trade.takeProfit2) : "—"} / ${trade.takeProfit3 ? fmtPrice(trade.takeProfit3) : "—"}`} />
                <MetricRow label="Planned R:R" value={trade.plannedRR ? fmtNum(trade.plannedRR, 2) : "—"} />
                <MetricRow label="Liquidation est." value={trade.liqPrice ? fmtPrice(trade.liqPrice) : "—"} />
              </div>
              <div>
                <MetricRow label="Quantity" value={`${fmtQty(trade.quantity)} (${fmtMoney(trade.positionValue, currency)})`} />
                <MetricRow label="Margin" value={trade.margin ? fmtMoney(trade.margin, currency) : "—"} />
                <MetricRow label="Risk (1R)" value={fmtMoney(trade.riskAmount, currency)} />
                <MetricRow label="Balance at open" value={trade.balanceAtOpen ? fmtMoney(trade.balanceAtOpen, currency) : "—"} />
                <MetricRow label="Risk % of balance" value={trade.riskPct ? `${fmtNum(trade.riskPct, 2)}%` : "—"} />
                {trade.status === "CLOSED" && (
                  <>
                    <MetricRow label="Exit" value={`${fmtPrice(trade.avgExitPrice)} · ${trade.exitReason ?? ""}`} />
                    <MetricRow
                      label="Net PnL"
                      value={`${fmtMoney(trade.netPnl ?? 0, currency)} · ${fmtR(trade.rMultiple ?? 0)}`}
                      valueClass={pnlColor(trade.netPnl)}
                    />
                    <MetricRow label="Fees + funding" value={fmtMoney(trade.fees + trade.fundingFees, currency)} />
                  </>
                )}
              </div>
            </div>

            {(trade.thesis || trade.invalidation) && (
              <div className="grid gap-3 sm:grid-cols-2 rounded-lg border border-border/60 bg-card/50 p-3 text-sm">
                {trade.thesis && (
                  <div>
                    <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground mb-1">Thesis</p>
                    <p className="whitespace-pre-wrap">{trade.thesis}</p>
                  </div>
                )}
                {trade.invalidation && (
                  <div>
                    <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground mb-1">Invalidation</p>
                    <p className="whitespace-pre-wrap">{trade.invalidation}</p>
                  </div>
                )}
              </div>
            )}

            {trade.status === "CLOSED" && (trade.lessons || trade.mistakes) && (
              <div className="rounded-lg border border-border/60 bg-card/50 p-3 text-sm space-y-2">
                {trade.mistakes && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-xs text-muted-foreground mr-1">Mistakes:</span>
                    {trade.mistakes.split(",").filter(Boolean).map((m) => (
                      <span key={m} className="rounded-full bg-red-500/10 border border-red-500/30 text-red-300 px-2 py-0.5 text-xs">
                        {MISTAKE_LABEL[m.trim()] ?? m.trim()}
                      </span>
                    ))}
                  </div>
                )}
                {trade.lessons && (
                  <div>
                    <span className="text-xs text-muted-foreground">Lessons: </span>
                    <span className="whitespace-pre-wrap">{trade.lessons}</span>
                  </div>
                )}
              </div>
            )}

            {/* Actions by status */}
            <div className="flex flex-wrap gap-2">
              {trade.status === "PLANNED" && (
                <Button className="bg-emerald-600 hover:bg-emerald-700" onClick={() => handleStatusChange("open")} disabled={busy}>
                  <Rocket className="h-4 w-4" /> Open this trade
                </Button>
              )}
              {trade.status === "OPEN" && (
                <Button className="bg-emerald-600 hover:bg-emerald-700" onClick={initCloseForm}>
                  <Flag className="h-4 w-4" /> Close trade
                </Button>
              )}
              <Button variant="outline" onClick={() => openTradeForm({ editId: trade.id })}>
                Edit
              </Button>
              {(trade.status === "PLANNED" || trade.status === "OPEN") && (
                <Button variant="outline" onClick={() => handleStatusChange("cancel")} disabled={busy}>
                  <XCircle className="h-4 w-4" /> Cancel
                </Button>
              )}
              <Button variant="outline" className="text-red-400 hover:text-red-300 ml-auto" onClick={() => setConfirmDelete(true)}>
                <Trash2 className="h-4 w-4" /> Delete
              </Button>
            </div>

            <Separator />

            {/* Check-in timeline */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold">Emotion & situation timeline</h3>
                {(trade.status === "OPEN" || trade.status === "PLANNED") && (
                  <Button size="sm" variant="secondary" onClick={() => setCiOpen((v) => !v)}>
                    <MessageSquarePlus className="h-4 w-4" /> Add check-in
                  </Button>
                )}
              </div>

              {ciOpen && (
                <div className="rounded-lg border border-border/70 bg-card/60 p-4 space-y-3">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <FieldLabel>Phase</FieldLabel>
                      <Select value={ciPhase} onValueChange={setCiPhase}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="BEFORE">Before</SelectItem>
                          <SelectItem value="DURING">During</SelectItem>
                          <SelectItem value="AFTER">After</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <FieldLabel hint={`${ciIntensity}/10`}>Intensity</FieldLabel>
                      <Slider min={1} max={10} step={1} value={[ciIntensity]} onValueChange={([v]) => setCiIntensity(v)} />
                    </div>
                  </div>
                  <div>
                    <FieldLabel>Emotion *</FieldLabel>
                    <div className="flex flex-wrap gap-1.5">
                      {EMOTIONS.map((e) => (
                        <EmotionChip key={e} emotion={e} compact selected={ciEmotion === e} onClick={() => setCiEmotion(e)} />
                      ))}
                    </div>
                  </div>
                  <div>
                    <FieldLabel>Situation</FieldLabel>
                    <ChipSelector
                      options={SITUATIONS}
                      selected={ciSituations}
                      onToggle={(v) =>
                        setCiSituations((cur) => (cur.includes(v) ? cur.filter((x) => x !== v) : [...cur, v]))
                      }
                      labels={SITUATION_LABEL}
                    />
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <FieldLabel>Urge</FieldLabel>
                      <Select value={ciUrge} onValueChange={setCiUrge}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {URGES.map((u) => (
                            <SelectItem key={u} value={u}>{URGE_LABEL[u]}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <FieldLabel>Action taken</FieldLabel>
                      <Input placeholder="What did you actually do?" value={ciAction} onChange={(e) => setCiAction(e.target.value)} />
                    </div>
                    <div>
                      <FieldLabel>Price at this moment</FieldLabel>
                      <Input type="number" inputMode="decimal" value={ciPrice} onChange={(e) => setCiPrice(e.target.value)} className="font-mono" />
                    </div>
                    <div>
                      <FieldLabel>Note</FieldLabel>
                      <Input placeholder="Quick thought…" value={ciNote} onChange={(e) => setCiNote(e.target.value)} />
                    </div>
                  </div>
                  <div className="flex justify-end">
                    <Button onClick={handleAddCheckIn} disabled={ciSaving}>
                      {ciSaving && <Loader2 className="h-4 w-4 animate-spin" />} Save check-in
                    </Button>
                  </div>
                </div>
              )}

              {trade.checkIns.length === 0 ? (
                <p className="text-sm text-muted-foreground px-1">
                  No check-ins yet. While the position is open, log how you feel — patterns will show up in analytics.
                </p>
              ) : (
                <div className="relative pl-5 space-y-4">
                  <div className="absolute left-[7px] top-2 bottom-2 w-px bg-border" />
                  {trade.checkIns.map((ci) => (
                    <div key={ci.id} className="relative">
                      <div className="absolute -left-5 top-1.5 h-3.5 w-3.5 rounded-full border-2 border-background bg-primary/70" />
                      <div className="rounded-lg border border-border/60 bg-card/50 p-3">
                        <div className="flex flex-wrap items-center gap-2 text-sm">
                          <span className="text-lg leading-none">{EMOTION_EMOJI[ci.emotion] ?? "🙂"}</span>
                          <span className="font-medium">{ci.emotion}</span>
                          <span className="rounded-full bg-secondary px-2 py-0.5 text-[11px] text-secondary-foreground">{ci.phase}</span>
                          <span className="text-[11px] text-muted-foreground">intensity {ci.intensity}/10</span>
                          <span className="ml-auto text-[11px] text-muted-foreground">{fmtDateTime(ci.createdAt)}</span>
                        </div>
                        {ci.priceAtTime ? (
                          <p className="mt-1 text-xs font-mono text-muted-foreground">Price: {fmtPrice(ci.priceAtTime)}</p>
                        ) : null}
                        {ci.situation && (
                          <div className="mt-1.5 flex flex-wrap gap-1">
                            {ci.situation.split(",").filter(Boolean).map((s) => (
                              <span key={s} className="rounded bg-secondary px-1.5 py-0.5 text-[11px] text-secondary-foreground">
                                {SITUATION_LABEL[s.trim()] ?? s.trim()}
                              </span>
                            ))}
                          </div>
                        )}
                        {ci.urge && ci.urge !== "NONE" && (
                          <p className="mt-1.5 text-xs text-amber-400">Urge: {URGE_LABEL[ci.urge] ?? ci.urge}{ci.actionTaken ? ` → did: ${ci.actionTaken}` : ""}</p>
                        )}
                        {ci.note && <p className="mt-1 text-sm text-muted-foreground">{ci.note}</p>}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Post-close review */}
            {trade.status === "CLOSED" && (
              <>
                <Separator />
                <div className="space-y-4">
                  <h3 className="text-sm font-semibold">Trade review</h3>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="flex items-center justify-between rounded-lg border border-border/60 p-3">
                      <span className="text-sm">Did you follow your plan?</span>
                      <Switch checked={followedPlan} onCheckedChange={setFollowedPlan} />
                    </div>
                    <div className="flex items-center justify-between rounded-lg border border-border/60 p-3">
                      <span className="text-sm">Emotion after</span>
                      <Select value={emotionAfterTag || undefined} onValueChange={setEmotionAfterTag}>
                        <SelectTrigger className="w-40"><SelectValue placeholder="Select" /></SelectTrigger>
                        <SelectContent>
                          {EMOTIONS.map((e) => (
                            <SelectItem key={e} value={e}>{EMOTION_EMOJI[e]} {e}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <FieldLabel hint={`${setupQuality}/5`}>Setup quality (A+ = 5)</FieldLabel>
                      <Slider min={1} max={5} step={1} value={[setupQuality]} onValueChange={([v]) => setSetupQuality(v)} />
                    </div>
                    <div>
                      <FieldLabel hint={`${executionRating}/5`}>Execution quality</FieldLabel>
                      <Slider min={1} max={5} step={1} value={[executionRating]} onValueChange={([v]) => setExecutionRating(v)} />
                    </div>
                  </div>
                  <div>
                    <FieldLabel>Mistakes made</FieldLabel>
                    <ChipSelector options={MISTAKES} selected={mistakes} onToggle={(v) => setMistakes((cur) => (cur.includes(v) ? cur.filter((x) => x !== v) : [...cur, v]))} labels={MISTAKE_LABEL} />
                  </div>
                  <div>
                    <FieldLabel hint="What will you do differently?">Lessons learned</FieldLabel>
                    <Textarea rows={2} value={lessons} onChange={(e) => setLessons(e.target.value)} />
                  </div>
                  <div className="flex justify-end">
                    <Button onClick={handleSaveReview} disabled={savingReview}>
                      {savingReview && <Loader2 className="h-4 w-4 animate-spin" />} Save review
                    </Button>
                  </div>
                </div>
              </>
            )}

            {/* Close trade nested dialog */}
            <Dialog open={closeOpen} onOpenChange={setCloseOpen}>
              <DialogContent className="max-w-md">
                <DialogHeader>
                  <DialogTitle>Close {trade.symbol}</DialogTitle>
                  <DialogDescription>PnL and R are calculated automatically.</DialogDescription>
                </DialogHeader>
                <div className="space-y-3">
                  <div>
                    <FieldLabel hint={trade.direction === "LONG" ? "Sell" : "Buy back"}>Exit price (avg) *</FieldLabel>
                    <Input type="number" inputMode="decimal" value={exitPrice} onChange={(e) => setExitPrice(e.target.value)} className="font-mono" />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <FieldLabel hint="entry + exit">Fees</FieldLabel>
                      <Input type="number" inputMode="decimal" value={fees} onChange={(e) => setFees(e.target.value)} className="font-mono" />
                    </div>
                    <div>
                      <FieldLabel hint="+ received / − paid">Funding</FieldLabel>
                      <Input type="number" inputMode="decimal" value={funding} onChange={(e) => setFunding(e.target.value)} className="font-mono" />
                    </div>
                  </div>
                  <div>
                    <FieldLabel>Exit reason</FieldLabel>
                    <Select value={reason} onValueChange={setReason}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {EXIT_REASONS.map((r) => (
                          <SelectItem key={r} value={r}>{r}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  {closePreview && (
                    <div className="rounded-lg border border-border/70 bg-card/60 p-3">
                      <MetricRow label="Gross PnL" value={fmtMoney(closePreview.grossPnl, currency)} valueClass={pnlColor(closePreview.grossPnl)} />
                      <MetricRow label="Net PnL" value={fmtMoney(closePreview.netPnl, currency)} valueClass={pnlColor(closePreview.netPnl)} />
                      <MetricRow label="R multiple" value={fmtR(closePreview.rMultiple)} valueClass={pnlColor(closePreview.rMultiple)} />
                      {closePreview.pnlPct !== undefined && (
                        <MetricRow label="% of account" value={`${fmtNum(closePreview.pnlPct, 2)}%`} valueClass={pnlColor(closePreview.pnlPct)} />
                      )}
                    </div>
                  )}
                  <div className="flex justify-end gap-2">
                    <Button variant="outline" onClick={() => setCloseOpen(false)}>Cancel</Button>
                    <Button className="bg-emerald-600 hover:bg-emerald-700" onClick={handleCloseTrade} disabled={closing}>
                      {closing && <Loader2 className="h-4 w-4 animate-spin" />} Close trade
                    </Button>
                  </div>
                </div>
              </DialogContent>
            </Dialog>

            <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Delete this trade?</AlertDialogTitle>
                  <AlertDialogDescription>
                    This permanently removes the trade and all of its check-ins. Consider cancelling instead to keep the history.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Keep it</AlertDialogCancel>
                  <AlertDialogAction className="bg-red-600 hover:bg-red-700" onClick={handleDelete}>
                    Delete permanently
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
