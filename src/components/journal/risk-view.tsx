"use client";

import { useEffect, useMemo, useState } from "react";
import { useJournal } from "./store";
import { computeDerived } from "./derive";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { FieldLabel, MetricRow } from "./ui-bits";
import { saveRiskSettings, addCashFlow, deleteCashFlow, setBalance } from "@/actions/settings-actions";
import { fmtMoney, fmtDateTime, fmtNum } from "@/lib/format";
import type { RiskSettings as RiskSettingsModel } from "@prisma/client";
import { toast } from "sonner";
import { Loader2, Trash2, ArrowDownToLine, ArrowUpFromLine, ShieldCheck, Pencil } from "lucide-react";

const num = (s: string) => {
  const v = parseFloat(s.replace(",", "."));
  return isFinite(v) ? v : 0;
};

interface SettingsForm {
  startingBalance: string;
  currency: string;
  riskPerTradePct: string;
  maxDailyLossPct: string;
  maxWeeklyLossPct: string;
  maxOpenRiskPct: string;
  maxOpenTrades: string;
  maxLeverage: string;
  defaultTakerFeePct: string;
  defaultMakerFeePct: string;
  maintenanceMarginPct: string;
  minRR: string;
  maxConsecLosses: string;
}

function toForm(s: RiskSettingsModel | null): SettingsForm {
  return {
    startingBalance: String(s?.startingBalance ?? 1000),
    currency: s?.currency ?? "USDT",
    riskPerTradePct: String(s?.riskPerTradePct ?? 1),
    maxDailyLossPct: String(s?.maxDailyLossPct ?? 3),
    maxWeeklyLossPct: String(s?.maxWeeklyLossPct ?? 6),
    maxOpenRiskPct: String(s?.maxOpenRiskPct ?? 3),
    maxOpenTrades: String(s?.maxOpenTrades ?? 3),
    maxLeverage: String(s?.maxLeverage ?? 10),
    defaultTakerFeePct: String(s?.defaultTakerFeePct ?? 0.055),
    defaultMakerFeePct: String(s?.defaultMakerFeePct ?? 0.02),
    maintenanceMarginPct: String(s?.maintenanceMarginPct ?? 0.5),
    minRR: String(s?.minRR ?? 1.5),
    maxConsecLosses: String(s?.maxConsecLosses ?? 3),
  };
}

export function RiskView() {
  const { data, refresh } = useJournal();
  const [form, setForm] = useState<SettingsForm>(toForm(null));
  const [saving, setSaving] = useState(false);

  // Cash flow form
  const [cfType, setCfType] = useState<"DEPOSIT" | "WITHDRAWAL">("DEPOSIT");
  const [cfAmount, setCfAmount] = useState("");
  const [cfNote, setCfNote] = useState("");
  const [cfSaving, setCfSaving] = useState(false);

  const derived = useMemo(() => (data ? computeDerived(data) : null), [data]);

  // Set balance dialog
  const [balOpen, setBalOpen] = useState(false);
  const [balTarget, setBalTarget] = useState("");
  const [balSaving, setBalSaving] = useState(false);

  useEffect(() => {
    if (data?.settings) setForm(toForm(data.settings));
  }, [data?.settings]);

  useEffect(() => {
    if (balOpen && derived) setBalTarget(String(derived.balance));
  }, [balOpen, derived]);

  const set = (k: keyof SettingsForm, v: string) => setForm((f) => ({ ...f, [k]: v }));

  async function save() {
    setSaving(true);
    try {
      const res = await saveRiskSettings({
        startingBalance: num(form.startingBalance),
        currency: form.currency.trim() || "USDT",
        riskPerTradePct: num(form.riskPerTradePct),
        maxDailyLossPct: num(form.maxDailyLossPct),
        maxWeeklyLossPct: num(form.maxWeeklyLossPct),
        maxOpenRiskPct: num(form.maxOpenRiskPct),
        maxOpenTrades: Math.round(num(form.maxOpenTrades)),
        maxLeverage: num(form.maxLeverage),
        defaultTakerFeePct: num(form.defaultTakerFeePct),
        defaultMakerFeePct: num(form.defaultMakerFeePct),
        maintenanceMarginPct: num(form.maintenanceMarginPct),
        minRR: num(form.minRR),
        maxConsecLosses: Math.round(num(form.maxConsecLosses)),
      });
      if (!res.ok) throw new Error(res.error);
      toast.success("Risk settings saved");
      await refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Invalid settings");
    } finally {
      setSaving(false);
    }
  }

  async function submitCashFlow() {
    if (!num(cfAmount)) return toast.error("Amount is required");
    setCfSaving(true);
    try {
      const res = await addCashFlow({ type: cfType, amount: num(cfAmount), note: cfNote || null });
      if (!res.ok) throw new Error(res.error);
      toast.success(`${cfType === "DEPOSIT" ? "Deposit" : "Withdrawal"} recorded`);
      setCfAmount("");
      setCfNote("");
      await refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed");
    } finally {
      setCfSaving(false);
    }
  }

  async function applyBalance() {
    const target = num(balTarget);
    if (!target) return toast.error("Enter a target balance");
    setBalSaving(true);
    try {
      const res = await setBalance(target);
      if (!res.ok) throw new Error(res.error);
      toast.success(
        res.adjustedBy && res.adjustedBy !== 0
          ? `Balance set to ${fmtMoney(target, form.currency)} (adjusted starting balance by ${fmtMoney(res.adjustedBy, form.currency)})`
          : `Balance set to ${fmtMoney(target, form.currency)}`
      );
      setBalOpen(false);
      await refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed");
    } finally {
      setBalSaving(false);
    }
  }

  return (
    <div className="grid gap-5 lg:grid-cols-5">
      {/* Settings form */}
      <Card className="lg:col-span-3 bg-card/60">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <ShieldCheck className="h-4 w-4 text-muted-foreground" /> Money management rules
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <FieldLabel hint="before trading PnL">Starting balance</FieldLabel>
              <Input type="number" inputMode="decimal" value={form.startingBalance} onChange={(e) => set("startingBalance", e.target.value)} className="font-mono" />
            </div>
            <div>
              <FieldLabel>Currency</FieldLabel>
              <Input value={form.currency} onChange={(e) => set("currency", e.target.value.toUpperCase())} className="font-mono" />
            </div>
            <div>
              <FieldLabel>Risk per trade %</FieldLabel>
              <Input type="number" inputMode="decimal" value={form.riskPerTradePct} onChange={(e) => set("riskPerTradePct", e.target.value)} className="font-mono" />
            </div>
          </div>

          <Separator />
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Loss limits & exposure</p>
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <FieldLabel>Max daily loss %</FieldLabel>
              <Input type="number" inputMode="decimal" value={form.maxDailyLossPct} onChange={(e) => set("maxDailyLossPct", e.target.value)} className="font-mono" />
            </div>
            <div>
              <FieldLabel>Max weekly loss %</FieldLabel>
              <Input type="number" inputMode="decimal" value={form.maxWeeklyLossPct} onChange={(e) => set("maxWeeklyLossPct", e.target.value)} className="font-mono" />
            </div>
            <div>
              <FieldLabel>Pause after N losses</FieldLabel>
              <Input type="number" value={form.maxConsecLosses} onChange={(e) => set("maxConsecLosses", e.target.value)} className="font-mono" />
            </div>
            <div>
              <FieldLabel>Max total open risk %</FieldLabel>
              <Input type="number" inputMode="decimal" value={form.maxOpenRiskPct} onChange={(e) => set("maxOpenRiskPct", e.target.value)} className="font-mono" />
            </div>
            <div>
              <FieldLabel>Max open trades</FieldLabel>
              <Input type="number" value={form.maxOpenTrades} onChange={(e) => set("maxOpenTrades", e.target.value)} className="font-mono" />
            </div>
            <div>
              <FieldLabel>Max leverage</FieldLabel>
              <Input type="number" inputMode="decimal" value={form.maxLeverage} onChange={(e) => set("maxLeverage", e.target.value)} className="font-mono" />
            </div>
          </div>

          <Separator />
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Fees & calculator defaults</p>
          <div className="grid gap-3 sm:grid-cols-4">
            <div>
              <FieldLabel>Taker fee %</FieldLabel>
              <Input type="number" inputMode="decimal" value={form.defaultTakerFeePct} onChange={(e) => set("defaultTakerFeePct", e.target.value)} className="font-mono" />
            </div>
            <div>
              <FieldLabel>Maker fee %</FieldLabel>
              <Input type="number" inputMode="decimal" value={form.defaultMakerFeePct} onChange={(e) => set("defaultMakerFeePct", e.target.value)} className="font-mono" />
            </div>
            <div>
              <FieldLabel>Maintenance margin %</FieldLabel>
              <Input type="number" inputMode="decimal" value={form.maintenanceMarginPct} onChange={(e) => set("maintenanceMarginPct", e.target.value)} className="font-mono" />
            </div>
            <div>
              <FieldLabel>Min R:R</FieldLabel>
              <Input type="number" inputMode="decimal" value={form.minRR} onChange={(e) => set("minRR", e.target.value)} className="font-mono" />
            </div>
          </div>

          <div className="flex justify-end">
            <Button onClick={save} disabled={saving}>
              {saving && <Loader2 className="h-4 w-4 animate-spin" />} Save settings
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Balance & cash flows */}
      <div className="lg:col-span-2 space-y-5">
        <Card className="bg-card/60">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base">Balance breakdown</CardTitle>
              <Button size="sm" variant="outline" onClick={() => setBalOpen(true)}>
                <Pencil className="h-4 w-4" /> Set balance
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            {derived && (
              <>
                <MetricRow label="Starting balance" value={fmtMoney(num(form.startingBalance), form.currency)} />
                <MetricRow label="Closed PnL" value={fmtMoney(derived.closedPnl, derived.currency)} valueClass={derived.closedPnl >= 0 ? "text-emerald-400" : "text-red-400"} />
                <MetricRow label="Deposits" value={fmtMoney(derived.deposits, derived.currency)} />
                <MetricRow label="Withdrawals" value={`−${fmtMoney(derived.withdrawals, derived.currency)}`} />
                <Separator className="my-2" />
                <MetricRow label="Current balance" value={fmtMoney(derived.balance, derived.currency)} valueClass="text-primary font-bold" />
              </>
            )}
          </CardContent>
        </Card>

        <Card className="bg-card/60">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Deposits & withdrawals</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <Button
                size="sm"
                variant={cfType === "DEPOSIT" ? "secondary" : "outline"}
                onClick={() => setCfType("DEPOSIT")}
              >
                <ArrowDownToLine className="h-4 w-4" /> Deposit
              </Button>
              <Button
                size="sm"
                variant={cfType === "WITHDRAWAL" ? "secondary" : "outline"}
                onClick={() => setCfType("WITHDRAWAL")}
              >
                <ArrowUpFromLine className="h-4 w-4" /> Withdraw
              </Button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Input type="number" inputMode="decimal" placeholder="Amount" value={cfAmount} onChange={(e) => setCfAmount(e.target.value)} className="font-mono" />
              <Input placeholder="Note (optional)" value={cfNote} onChange={(e) => setCfNote(e.target.value)} />
            </div>
            <Button className="w-full" variant="outline" onClick={submitCashFlow} disabled={cfSaving}>
              {cfSaving && <Loader2 className="h-4 w-4 animate-spin" />} Record {cfType === "DEPOSIT" ? "deposit" : "withdrawal"}
            </Button>
            <div className="max-h-64 space-y-1.5 overflow-y-auto pt-1">
              {(data?.cashFlows ?? []).length === 0 ? (
                <p className="py-4 text-center text-sm text-muted-foreground">No cash flows recorded.</p>
              ) : (
                data!.cashFlows.map((cf) => (
                  <div key={cf.id} className="flex items-center gap-2 rounded-lg border border-border/60 px-3 py-2 text-sm">
                    {cf.type === "DEPOSIT" ? (
                      <ArrowDownToLine className="h-4 w-4 text-emerald-400" />
                    ) : (
                      <ArrowUpFromLine className="h-4 w-4 text-red-400" />
                    )}
                    <div className="min-w-0">
                      <p className="font-mono font-medium">
                        {cf.type === "DEPOSIT" ? "+" : "−"}
                        {fmtMoney(cf.amount, data?.settings?.currency)} {cf.note && <span className="font-sans text-xs text-muted-foreground">· {cf.note}</span>}
                      </p>
                      <p className="text-[11px] text-muted-foreground">{fmtDateTime(cf.createdAt)}</p>
                    </div>
                    <Button
                      size="icon"
                      variant="ghost"
                      className="ml-auto h-7 w-7 text-muted-foreground hover:text-red-400"
                      onClick={async () => {
                        await deleteCashFlow(cf.id);
                        await refresh();
                      }}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                ))
              )}
            </div>
            {derived && derived.dailyLossMax > 0 && (
              <p className="text-[11px] text-muted-foreground">
                Daily loss limit is currently {fmtMoney(derived.dailyLossMax, derived.currency)} ({fmtNum(data?.settings?.maxDailyLossPct ?? 3, 0)}% of balance).
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Set balance dialog */}
      <Dialog open={balOpen} onOpenChange={setBalOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Set current balance</DialogTitle>
            <DialogDescription>
              Your balance is derived as starting balance + closed PnL + deposits − withdrawals. This shifts the starting balance so the current balance equals the amount you enter.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <FieldLabel>Target balance ({form.currency || "USDT"})</FieldLabel>
            <Input type="number" inputMode="decimal" value={balTarget} onChange={(e) => setBalTarget(e.target.value)} className="font-mono" />
            {derived && (
              <p className="text-[11px] text-muted-foreground">
                Current balance: {fmtMoney(derived.balance, derived.currency)}. Difference:{" "}
                {fmtMoney(num(balTarget) - derived.balance, derived.currency)}
              </p>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setBalOpen(false)} disabled={balSaving}>
              Cancel
            </Button>
            <Button onClick={applyBalance} disabled={balSaving}>
              {balSaving && <Loader2 className="h-4 w-4 animate-spin" />} Set balance
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
