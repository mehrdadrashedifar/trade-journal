"use client";

import { useMemo, useState } from "react";
import { useJournal } from "./store";
import { computeDerived } from "./derive";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { WarningBanner, FieldLabel, MetricRow } from "./ui-bits";
import { calculatePosition, type Direction } from "@/lib/calc";
import { fmtMoney, fmtNum, fmtPrice, fmtQty } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Calculator, ArrowRightLeft } from "lucide-react";

const num = (s: string) => {
  const v = parseFloat(s.replace(",", "."));
  return isFinite(v) ? v : 0;
};

export function CalculatorView() {
  const { data, openTradeForm } = useJournal();
  const derived = useMemo(() => (data ? computeDerived(data) : null), [data]);
  const settings = data?.settings ?? null;

  const [direction, setDirection] = useState<Direction>("LONG");
  const [entry, setEntry] = useState("");
  const [stopLoss, setStopLoss] = useState("");
  const [tp1, setTp1] = useState("");
  const [tp2, setTp2] = useState("");
  const [tp3, setTp3] = useState("");
  const [leverage, setLeverage] = useState("5");
  const [riskMode, setRiskMode] = useState<"pct" | "amount">("pct");
  const [riskPct, setRiskPct] = useState(String(settings?.riskPerTradePct ?? 1));
  const [riskAmount, setRiskAmount] = useState("50");

  const calc = useMemo(() => {
    const e = num(entry);
    const sl = num(stopLoss);
    const balance = derived?.balance ?? settings?.startingBalance ?? 0;
    if (!e || !sl) return null;
    const input = {
      balance,
      direction,
      entry: e,
      stopLoss: sl,
      takeProfits: [num(tp1), num(tp2), num(tp3)].filter(Boolean),
      leverage: Math.max(1, num(leverage)),
      feePct: settings?.defaultTakerFeePct ?? 0.055,
      maintenanceMarginPct: settings?.maintenanceMarginPct ?? 0.5,
    } as Parameters<typeof calculatePosition>[0];
    if (riskMode === "pct") input.riskPct = num(riskPct) || 1;
    else input.riskAmount = num(riskAmount);
    return calculatePosition(input);
  }, [entry, stopLoss, tp1, tp2, tp3, leverage, riskMode, riskPct, riskAmount, direction, derived?.balance, settings]);

  const balance = derived?.balance ?? 0;
  const currency = derived?.currency ?? "USDT";

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      {/* Inputs */}
      <Card className="bg-card/60">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <Calculator className="h-4 w-4 text-muted-foreground" /> Inputs
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-2">
            {(["LONG", "SHORT"] as const).map((d) => (
              <Button
                key={d}
                variant={direction === d ? "default" : "outline"}
                className={direction === d ? (d === "LONG" ? "bg-emerald-600 hover:bg-emerald-700" : "bg-red-600 hover:bg-red-700") : ""}
                onClick={() => setDirection(d)}
              >
                {d}
              </Button>
            ))}
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <FieldLabel hint={fmtMoney(balance, currency)}>Balance</FieldLabel>
              <Input value={fmtNum(balance, 2)} disabled className="font-mono" />
            </div>
            <div>
              <FieldLabel>Entry price *</FieldLabel>
              <Input type="number" inputMode="decimal" placeholder="65000" value={entry} onChange={(e) => setEntry(e.target.value)} className="font-mono" />
            </div>
            <div>
              <FieldLabel>Stop loss *</FieldLabel>
              <Input type="number" inputMode="decimal" placeholder="64000" value={stopLoss} onChange={(e) => setStopLoss(e.target.value)} className="font-mono" />
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <FieldLabel>Take profit 1</FieldLabel>
              <Input type="number" inputMode="decimal" placeholder="68000" value={tp1} onChange={(e) => setTp1(e.target.value)} className="font-mono" />
            </div>
            <div>
              <FieldLabel>TP2</FieldLabel>
              <Input type="number" inputMode="decimal" value={tp2} onChange={(e) => setTp2(e.target.value)} className="font-mono" />
            </div>
            <div>
              <FieldLabel>TP3</FieldLabel>
              <Input type="number" inputMode="decimal" value={tp3} onChange={(e) => setTp3(e.target.value)} className="font-mono" />
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <FieldLabel>Leverage</FieldLabel>
              <Input type="number" inputMode="decimal" value={leverage} onChange={(e) => setLeverage(e.target.value)} className="font-mono" />
            </div>
            <div>
              <FieldLabel>Risk by</FieldLabel>
              <div className="grid grid-cols-2 gap-2">
                <Button size="sm" variant={riskMode === "pct" ? "secondary" : "outline"} onClick={() => setRiskMode("pct")}>%</Button>
                <Button size="sm" variant={riskMode === "amount" ? "secondary" : "outline"} onClick={() => setRiskMode("amount")}>$</Button>
              </div>
            </div>
            <div>
              {riskMode === "pct" ? (
                <>
                  <FieldLabel>Risk %</FieldLabel>
                  <Input type="number" inputMode="decimal" value={riskPct} onChange={(e) => setRiskPct(e.target.value)} className="font-mono" />
                </>
              ) : (
                <>
                  <FieldLabel>Risk $</FieldLabel>
                  <Input type="number" inputMode="decimal" value={riskAmount} onChange={(e) => setRiskAmount(e.target.value)} className="font-mono" />
                </>
              )}
            </div>
          </div>
          <p className="text-xs text-muted-foreground">
            Fee rate {settings?.defaultTakerFeePct ?? 0.055}% per side · maintenance margin {settings?.maintenanceMarginPct ?? 0.5}% — change in Risk settings.
          </p>
        </CardContent>
      </Card>

      {/* Outputs */}
      <div className="space-y-4">
        <Card className="bg-card/60">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <ArrowRightLeft className="h-4 w-4 text-muted-foreground" /> Result
            </CardTitle>
          </CardHeader>
          <CardContent>
            {!calc ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                Enter an entry price and a stop loss to size the position.
              </p>
            ) : (
              <>
                <div className="mb-3 rounded-lg bg-primary/10 p-3 text-center">
                  <p className="text-xs uppercase tracking-wide text-muted-foreground">Position size</p>
                  <p className="font-mono text-2xl font-bold text-primary">
                    {fmtQty(calc.quantity)} <span className="text-sm font-normal text-muted-foreground">units</span>
                  </p>
                  <p className="font-mono text-sm text-muted-foreground">
                    {fmtMoney(calc.positionValue, currency)} notional
                  </p>
                </div>
                <div className="grid gap-x-6 sm:grid-cols-2">
                  <div>
                    <MetricRow label="Risk amount" value={fmtMoney(calc.riskAmount, currency)} />
                    <MetricRow label="Stop distance" value={`${fmtPrice(calc.stopDistance)} (${fmtNum(calc.stopDistancePct, 2)}%)`} />
                    <MetricRow label="Margin required" value={fmtMoney(calc.margin, currency)} />
                    <MetricRow label="Margin % of balance" value={fmtNum(calc.marginPctOfBalance, 1) + "%"} />
                  </div>
                  <div>
                    <MetricRow label="Est. liquidation" value={fmtPrice(calc.liquidationPrice)} />
                    <MetricRow label="Break-even" value={fmtPrice(calc.breakEven)} />
                    <MetricRow label="Est. fees (round trip)" value={fmtMoney(calc.estFees, currency)} />
                    <MetricRow label="Loss at SL (with fees)" value={fmtMoney(calc.riskAmount, currency)} />
                  </div>
                </div>
                {calc.targets.length > 0 && (
                  <div className="mt-3 border-t border-border/60 pt-2">
                    {calc.targets.map((t, i) => (
                      <MetricRow
                        key={i}
                        label={`TP${i + 1} @ ${fmtPrice(t.price)}`}
                        value={`R:R ${fmtNum(t.rr, 2)} → ${fmtMoney(t.profit, currency)}`}
                        valueClass={t.profit >= 0 ? "text-emerald-400" : "text-red-400"}
                      />
                    ))}
                  </div>
                )}
              </>
            )}
          </CardContent>
        </Card>

        {calc && calc.warnings.length > 0 && (
          <div className="space-y-2">
            {calc.warnings.map((w, i) => (
              <WarningBanner key={i} level="danger" text={w} />
            ))}
          </div>
        )}

        {calc && (
          <Button
            className="w-full"
            onClick={() =>
              openTradeForm({
                prefill: {
                  direction,
                  entry: num(entry),
                  stopLoss: num(stopLoss),
                  takeProfit1: num(tp1) || undefined,
                  takeProfit2: num(tp2) || undefined,
                  takeProfit3: num(tp3) || undefined,
                  leverage: num(leverage),
                  riskAmount: calc.riskAmount,
                  liqPrice: calc.liquidationPrice,
                },
              })
            }
          >
            Create trade from this calculation
          </Button>
        )}

        <p className={cn("text-xs text-muted-foreground")}>
          Formulas: quantity = risk / (stop distance + entry fee + SL fee). Liquidation (isolated) ≈
          entry × (1 ∓ 1/lev ± mmr). Always verify with your exchange&apos;s calculator.
        </p>
      </div>
    </div>
  );
}
