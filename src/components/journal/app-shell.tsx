"use client";

import { useEffect } from "react";
import { useJournal, type View } from "./store";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { Toaster } from "@/components/ui/sonner";
import {
  LayoutDashboard,
  BookOpenText,
  Calculator,
  BarChart3,
  ShieldCheck,
  CalendarCheck,
  Settings2,
  Plus,
  CandlestickChart,
  Loader2,
} from "lucide-react";
import { DashboardView } from "./dashboard-view";
import { TradesView } from "./trades-view";
import { CalculatorView } from "./calculator-view";
import { AnalyticsView } from "./analytics-view";
import { RiskView } from "./risk-view";
import { ReviewView } from "./review-view";
import { SettingsView } from "./settings-view";
import { TradeFormDialog } from "./trade-form-dialog";
import { TradeDetailDialog } from "./trade-detail-dialog";

const NAV: { id: View; label: string; icon: typeof LayoutDashboard; hint: string }[] = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard, hint: "Overview & open risk" },
  { id: "trades", label: "Trades", icon: BookOpenText, hint: "Full journal" },
  { id: "calculator", label: "Calculator", icon: Calculator, hint: "Position sizing" },
  { id: "analytics", label: "Analytics", icon: BarChart3, hint: "Performance & psychology" },
  { id: "risk", label: "Risk", icon: ShieldCheck, hint: "Money management" },
  { id: "review", label: "Review", icon: CalendarCheck, hint: "Daily log & retros" },
  { id: "settings", label: "Settings", icon: Settings2, hint: "Strategies, tags, export" },
];

const VIEW_TITLES: Record<View, string> = {
  dashboard: "Dashboard",
  trades: "Trade Journal",
  calculator: "Position Size Calculator",
  analytics: "Performance Analytics",
  risk: "Money Management",
  review: "Reviews & Daily Log",
  settings: "Settings",
};

export function JournalApp() {
  const { view, setView, data, loading, loaded, refresh, openTradeForm } = useJournal();

  useEffect(() => {
    void refresh();
  }, [refresh]);

  // Keyboard shortcuts: N = new trade, C = calculator, D = dashboard
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (
        el &&
        (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT" || el.isContentEditable)
      )
        return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "n" || e.key === "N") {
        e.preventDefault();
        openTradeForm();
      } else if (e.key === "c" || e.key === "C") {
        setView("calculator");
      } else if (e.key === "d" || e.key === "D") {
        setView("dashboard");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [openTradeForm, setView]);

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      {/* Sidebar (desktop) */}
      <aside className="hidden lg:flex w-60 shrink-0 flex-col border-r border-border/60 bg-card/40">
        <div className="flex items-center gap-2.5 px-5 h-16 border-b border-border/60">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-400">
            <CandlestickChart className="h-5 w-5" />
          </div>
          <div>
            <p className="text-sm font-semibold leading-tight">Crypto Journal</p>
            <p className="text-[11px] text-muted-foreground leading-tight">Trade. Feel. Review.</p>
          </div>
        </div>
        <nav className="flex-1 px-3 py-4 space-y-1">
          {NAV.map((item) => (
            <button
              key={item.id}
              onClick={() => setView(item.id)}
              className={cn(
                "flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors text-left",
                view === item.id
                  ? "bg-primary/10 text-primary"
                  : "text-muted-foreground hover:bg-accent hover:text-foreground"
              )}
            >
              <item.icon className="h-4 w-4 shrink-0" />
              <span className="flex-1">{item.label}</span>
            </button>
          ))}
        </nav>
        <div className="px-3 pb-4">
          <Button className="w-full" onClick={() => openTradeForm()}>
            <Plus className="h-4 w-4" /> New trade
          </Button>
          <p className="mt-3 px-1 text-[11px] leading-relaxed text-muted-foreground/70">
            Shortcuts: <kbd className="font-mono">N</kbd> new trade ·{" "}
            <kbd className="font-mono">C</kbd> calculator · <kbd className="font-mono">D</kbd> dashboard
          </p>
        </div>
      </aside>

      {/* Main column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top bar */}
        <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-border/60 bg-background/80 px-4 sm:px-6 backdrop-blur">
          <div className="lg:hidden flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-400">
              <CandlestickChart className="h-4 w-4" />
            </div>
            <span className="font-semibold text-sm">Crypto Journal</span>
          </div>
          <h1 className="hidden lg:block text-base font-semibold">{VIEW_TITLES[view]}</h1>
          <div className="ml-auto flex items-center gap-2">
            {loading && !loaded && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}
            <Button size="sm" onClick={() => openTradeForm()} className="lg:hidden">
              <Plus className="h-4 w-4" />
            </Button>
            <Button size="sm" className="hidden lg:inline-flex" onClick={() => openTradeForm()}>
              <Plus className="h-4 w-4" /> New trade
            </Button>
          </div>
        </header>

        {/* Mobile nav (horizontal scroll tabs) */}
        <div className="lg:hidden border-b border-border/60 bg-card/30">
          <div className="flex gap-1 overflow-x-auto px-3 py-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {NAV.map((item) => (
              <button
                key={item.id}
                onClick={() => setView(item.id)}
                className={cn(
                  "flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-medium transition-colors min-h-[36px]",
                  view === item.id
                    ? "bg-primary/15 text-primary"
                    : "text-muted-foreground hover:bg-accent"
                )}
              >
                <item.icon className="h-3.5 w-3.5" />
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {/* Content */}
        <main className="flex-1">
          {!loaded ? (
            <div className="p-4 sm:p-6 space-y-4">
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {Array.from({ length: 4 }).map((_, i) => (
                  <Skeleton key={i} className="h-24 rounded-xl" />
                ))}
              </div>
              <Skeleton className="h-64 rounded-xl" />
            </div>
          ) : (
            <div className="p-4 sm:p-6 pb-16">
              {view === "dashboard" && <DashboardView />}
              {view === "trades" && <TradesView />}
              {view === "calculator" && <CalculatorView />}
              {view === "analytics" && <AnalyticsView />}
              {view === "risk" && <RiskView />}
              {view === "review" && <ReviewView />}
              {view === "settings" && <SettingsView />}
            </div>
          )}
        </main>

        {/* Sticky footer */}
        <footer className="mt-auto border-t border-border/60 bg-card/40 px-4 sm:px-6 py-3">
          <ScrollArea className="max-h-10">
            <p className="text-[11px] text-muted-foreground">
              Local-first personal trade journal · Liquidation prices & fee calculations are estimates —
              always verify with your exchange before placing an order. Not financial advice.
            </p>
          </ScrollArea>
        </footer>
      </div>

      {/* Global dialogs */}
      <TradeFormDialog />
      <TradeDetailDialog />
      <Toaster position="top-right" richColors closeButton />
    </div>
  );
}
