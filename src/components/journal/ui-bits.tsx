"use client";

import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { EMOTION_EMOJI } from "@/lib/constants";
import { AlertTriangle, ShieldAlert } from "lucide-react";
import type { ReactNode } from "react";

export function StatCard({
  label,
  value,
  sub,
  valueClass,
  icon,
}: {
  label: string;
  value: ReactNode;
  sub?: ReactNode;
  valueClass?: string;
  icon?: ReactNode;
}) {
  return (
    <Card className="bg-card/60">
      <CardContent className="p-4">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">{label}</p>
          {icon && <span className="text-muted-foreground">{icon}</span>}
        </div>
        <p className={cn("mt-1.5 text-xl font-semibold font-mono tabular-nums", valueClass)}>{value}</p>
        {sub && <div className="mt-1 text-xs text-muted-foreground">{sub}</div>}
      </CardContent>
    </Card>
  );
}

export function WarningBanner({
  level,
  text,
}: {
  level: "danger" | "warning";
  text: string;
}) {
  const danger = level === "danger";
  return (
    <div
      className={cn(
        "flex items-start gap-2.5 rounded-lg border px-3.5 py-2.5 text-sm",
        danger
          ? "border-red-500/40 bg-red-500/10 text-red-300"
          : "border-amber-500/40 bg-amber-500/10 text-amber-300"
      )}
    >
      {danger ? (
        <ShieldAlert className="h-4 w-4 mt-0.5 shrink-0" />
      ) : (
        <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0" />
      )}
      <span>{text}</span>
    </div>
  );
}

export function DirectionBadge({ direction }: { direction: string }) {
  return (
    <Badge
      variant="outline"
      className={cn(
        "font-semibold",
        direction === "LONG"
          ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-400"
          : "border-red-500/40 bg-red-500/10 text-red-400"
      )}
    >
      {direction}
    </Badge>
  );
}

const STATUS_STYLES: Record<string, string> = {
  PLANNED: "border-zinc-500/40 bg-zinc-500/10 text-zinc-300",
  OPEN: "border-amber-500/40 bg-amber-500/10 text-amber-400",
  CLOSED: "border-sky-500/40 bg-sky-500/10 text-sky-400",
  CANCELLED: "border-zinc-600/40 bg-zinc-600/10 text-zinc-500",
};

export function StatusBadge({ status }: { status: string }) {
  return (
    <Badge variant="outline" className={cn("font-medium", STATUS_STYLES[status] ?? "")}>
      {status}
    </Badge>
  );
}

export function EmotionChip({
  emotion,
  selected,
  onClick,
  compact,
}: {
  emotion: string;
  selected?: boolean;
  onClick?: () => void;
  compact?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors min-h-[32px]",
        selected
          ? "border-primary bg-primary/15 text-primary"
          : "border-border bg-card text-muted-foreground hover:bg-accent hover:text-foreground",
        compact && "px-2 py-1 min-h-[28px]"
      )}
    >
      <span>{EMOTION_EMOJI[emotion] ?? "🙂"}</span>
      {emotion}
    </button>
  );
}

export function ChipSelector({
  options,
  selected,
  onToggle,
  labels,
}: {
  options: readonly string[];
  selected: string[];
  onToggle: (v: string) => void;
  labels?: Record<string, string>;
}) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {options.map((opt) => (
        <button
          key={opt}
          type="button"
          onClick={() => onToggle(opt)}
          className={cn(
            "rounded-full border px-2.5 py-1 text-xs font-medium transition-colors min-h-[28px]",
            selected.includes(opt)
              ? "border-primary bg-primary/15 text-primary"
              : "border-border bg-card text-muted-foreground hover:bg-accent hover:text-foreground"
          )}
        >
          {labels?.[opt] ?? opt}
        </button>
      ))}
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon?: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border bg-card/40 px-6 py-12 text-center">
      {icon && <div className="text-muted-foreground">{icon}</div>}
      <p className="font-medium">{title}</p>
      {description && <p className="max-w-md text-sm text-muted-foreground">{description}</p>}
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}

export function FieldLabel({ children, hint }: { children: ReactNode; hint?: string }) {
  return (
    <div className="mb-1.5 flex items-baseline justify-between gap-2">
      <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
        {children}
      </label>
      {hint && <span className="text-[11px] text-muted-foreground/70">{hint}</span>}
    </div>
  );
}

export function MetricRow({ label, value, valueClass }: { label: string; value: ReactNode; valueClass?: string }) {
  return (
    <div className="flex items-center justify-between gap-3 py-1.5 text-sm">
      <span className="text-muted-foreground">{label}</span>
      <span className={cn("font-mono tabular-nums font-medium", valueClass)}>{value}</span>
    </div>
  );
}
