// Formatting helpers shared across the UI

export function fmtMoney(n: number | null | undefined, currency = "USDT", decimals?: number): string {
  const v = n ?? 0;
  const d = decimals ?? (Math.abs(v) >= 1000 ? 0 : 2);
  const sign = v < 0 ? "-" : "";
  const abs = Math.abs(v);
  const formatted = abs.toLocaleString("en-US", {
    minimumFractionDigits: d,
    maximumFractionDigits: d,
  });
  return `${sign}${formatted} ${currency}`;
}

export function fmtSigned(n: number | null | undefined, currency = "USDT"): string {
  const v = n ?? 0;
  const prefix = v > 0 ? "+" : "";
  return `${prefix}${fmtMoney(v, currency)}`;
}

export function fmtPrice(n: number | null | undefined): string {
  const v = n ?? 0;
  if (v === 0) return "—";
  if (v >= 1000) return v.toLocaleString("en-US", { maximumFractionDigits: 2 });
  if (v >= 1) return v.toLocaleString("en-US", { maximumFractionDigits: 4 });
  return v.toLocaleString("en-US", { maximumFractionDigits: 8 });
}

export function fmtNum(n: number | null | undefined, decimals = 2): string {
  const v = n ?? 0;
  if (!isFinite(v)) return "∞";
  return v.toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
}

export function fmtPct(n: number | null | undefined, decimals = 1): string {
  return `${fmtNum(n, decimals)}%`;
}

export function fmtR(n: number | null | undefined): string {
  const v = n ?? 0;
  const prefix = v > 0 ? "+" : "";
  return `${prefix}${fmtNum(v, 2)}R`;
}

export function fmtQty(n: number | null | undefined): string {
  const v = n ?? 0;
  if (v >= 1000) return v.toLocaleString("en-US", { maximumFractionDigits: 2 });
  if (v >= 1) return v.toLocaleString("en-US", { maximumFractionDigits: 4 });
  return v.toLocaleString("en-US", { maximumFractionDigits: 6 });
}

export function fmtDate(d: Date | string | null | undefined): string {
  if (!d) return "—";
  const date = typeof d === "string" ? new Date(d) : d;
  return date.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "2-digit" });
}

export function fmtDateTime(d: Date | string | null | undefined): string {
  if (!d) return "—";
  const date = typeof d === "string" ? new Date(d) : d;
  return `${date.toLocaleDateString("en-GB", { day: "2-digit", month: "short" })} ${date.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}`;
}

export function fmtDuration(minutes: number): string {
  if (!minutes || minutes <= 0) return "—";
  if (minutes < 60) return `${Math.round(minutes)}m`;
  if (minutes < 60 * 24) {
    const h = Math.floor(minutes / 60);
    const m = Math.round(minutes % 60);
    return m ? `${h}h ${m}m` : `${h}h`;
  }
  const days = Math.floor(minutes / (60 * 24));
  const h = Math.round((minutes % (60 * 24)) / 60);
  return h ? `${days}d ${h}h` : `${days}d`;
}

export const pnlColor = (n: number | null | undefined) =>
  (n ?? 0) > 0 ? "text-emerald-400" : (n ?? 0) < 0 ? "text-red-400" : "text-muted-foreground";

export const directionBadge = (d: string) =>
  d === "LONG"
    ? "bg-emerald-500/15 text-emerald-400 border-emerald-500/30"
    : "bg-red-500/15 text-red-400 border-red-500/30";
