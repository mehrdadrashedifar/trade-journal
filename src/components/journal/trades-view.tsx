"use client";

import { useMemo, useState } from "react";
import { useJournal } from "./store";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { DirectionBadge, StatusBadge, EmptyState } from "./ui-bits";
import { fmtDate, fmtMoney, fmtNum, fmtPrice, fmtQty, fmtR, pnlColor } from "@/lib/format";
import { EMOTION_EMOJI } from "@/lib/constants";
import { BookOpenText, Plus, Download } from "lucide-react";

const PAGE_SIZE = 25;

export function TradesView() {
  const { data, openDetail, openTradeForm } = useJournal();
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("ALL");
  const [direction, setDirection] = useState("ALL");
  const [strategy, setStrategy] = useState("ALL");
  const [tag, setTag] = useState("ALL");
  const [result, setResult] = useState("ALL");
  const [sort, setSort] = useState("newest");
  const [page, setPage] = useState(0);

  const filtered = useMemo(() => {
    let list = data?.trades ?? [];
    if (q) {
      const needle = q.toLowerCase();
      list = list.filter(
        (t) =>
          t.symbol.toLowerCase().includes(needle) ||
          (t.thesis ?? "").toLowerCase().includes(needle) ||
          (t.notes ?? "").toLowerCase().includes(needle)
      );
    }
    if (status !== "ALL") list = list.filter((t) => t.status === status);
    if (direction !== "ALL") list = list.filter((t) => t.direction === direction);
    if (strategy !== "ALL")
      list = list.filter((t) => String(t.strategyId ?? "none") === strategy);
    if (tag !== "ALL") list = list.filter((t) => t.tags.some((tt) => String(tt.tagId) === tag));
    if (result === "WIN") list = list.filter((t) => (t.netPnl ?? 0) > 0);
    if (result === "LOSS") list = list.filter((t) => (t.netPnl ?? 0) < 0);

    const sorted = [...list];
    switch (sort) {
      case "oldest":
        sorted.sort((a, b) => new Date(a.openedAt).getTime() - new Date(b.openedAt).getTime());
        break;
      case "best":
        sorted.sort((a, b) => (b.netPnl ?? -Infinity) - (a.netPnl ?? -Infinity));
        break;
      case "worst":
        sorted.sort((a, b) => (a.netPnl ?? Infinity) - (b.netPnl ?? Infinity));
        break;
      case "bestR":
        sorted.sort((a, b) => (b.rMultiple ?? -Infinity) - (a.rMultiple ?? -Infinity));
        break;
      default:
        sorted.sort((a, b) => new Date(b.openedAt).getTime() - new Date(a.openedAt).getTime());
    }
    return sorted;
  }, [data, q, status, direction, strategy, tag, result, sort]);

  const currency = data?.settings?.currency ?? "USDT";
  const pageRows = filtered.slice(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE);
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const filteredPnl = filtered
    .filter((t) => t.status === "CLOSED")
    .reduce((a, t) => a + (t.netPnl ?? 0), 0);

  function exportCsv() {
    const header = [
      "id", "openedAt", "closedAt", "symbol", "direction", "status", "strategy", "timeframe",
      "entry", "exit", "qty", "positionValue", "leverage", "riskAmount", "netPnl", "rMultiple",
      "fees", "funding", "exitReason", "mistakes", "emotionBeforeTag", "emotionAfterTag",
      "followedPlan", "setupQuality", "executionRating", "thesis", "lessons",
    ];
    const esc = (v: unknown) => {
      const s = v === null || v === undefined ? "" : String(v);
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const rows = filtered.map((t) =>
      [
        t.id,
        new Date(t.openedAt).toISOString(),
        t.closedAt ? new Date(t.closedAt).toISOString() : "",
        t.symbol,
        t.direction,
        t.status,
        t.strategy?.name ?? "",
        t.timeframe ?? "",
        t.entryPrice,
        t.avgExitPrice ?? "",
        t.quantity,
        t.positionValue,
        t.leverage,
        t.riskAmount,
        t.netPnl ?? "",
        t.rMultiple ?? "",
        t.fees,
        t.fundingFees,
        t.exitReason ?? "",
        t.mistakes ?? "",
        t.emotionBeforeTag ?? "",
        t.emotionAfterTag ?? "",
        t.followedPlan === null || t.followedPlan === undefined ? "" : t.followedPlan ? "yes" : "no",
        t.setupQuality ?? "",
        t.executionRating ?? "",
        t.thesis ?? "",
        t.lessons ?? "",
      ].map(esc).join(",")
    );
    const blob = new Blob([[header.join(","), ...rows].join("\n")], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `trades-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-4">
      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2">
        <Input
          placeholder="Search symbol / thesis / notes…"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setPage(0);
          }}
          className="w-full sm:w-64"
        />
        <Select value={status} onValueChange={(v) => { setStatus(v); setPage(0); }}>
          <SelectTrigger className="w-[130px]"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All statuses</SelectItem>
            {["PLANNED", "OPEN", "CLOSED", "CANCELLED"].map((s) => (
              <SelectItem key={s} value={s}>{s}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={direction} onValueChange={(v) => { setDirection(v); setPage(0); }}>
          <SelectTrigger className="w-[120px]"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">Both sides</SelectItem>
            <SelectItem value="LONG">LONG</SelectItem>
            <SelectItem value="SHORT">SHORT</SelectItem>
          </SelectContent>
        </Select>
        <Select value={strategy} onValueChange={(v) => { setStrategy(v); setPage(0); }}>
          <SelectTrigger className="w-[150px]"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All strategies</SelectItem>
            <SelectItem value="none">No strategy</SelectItem>
            {(data?.strategies ?? []).map((s) => (
              <SelectItem key={s.id} value={String(s.id)}>{s.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={tag} onValueChange={(v) => { setTag(v); setPage(0); }}>
          <SelectTrigger className="w-[120px]"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All tags</SelectItem>
            {(data?.tags ?? []).map((t) => (
              <SelectItem key={t.id} value={String(t.id)}>{t.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={result} onValueChange={(v) => { setResult(v); setPage(0); }}>
          <SelectTrigger className="w-[110px]"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">Win & loss</SelectItem>
            <SelectItem value="WIN">Winners</SelectItem>
            <SelectItem value="LOSS">Losers</SelectItem>
          </SelectContent>
        </Select>
        <Select value={sort} onValueChange={setSort}>
          <SelectTrigger className="w-[150px]"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="newest">Newest first</SelectItem>
            <SelectItem value="oldest">Oldest first</SelectItem>
            <SelectItem value="best">Best PnL</SelectItem>
            <SelectItem value="worst">Worst PnL</SelectItem>
            <SelectItem value="bestR">Best R</SelectItem>
          </SelectContent>
        </Select>
        <div className="ml-auto flex gap-2">
          <Button variant="outline" size="sm" onClick={exportCsv}>
            <Download className="h-4 w-4" /> CSV
          </Button>
          <Button size="sm" onClick={() => openTradeForm()}>
            <Plus className="h-4 w-4" /> New
          </Button>
        </div>
      </div>

      <p className="text-xs text-muted-foreground">
        {filtered.length} trades · filtered closed PnL{" "}
        <span className={`font-mono font-medium ${pnlColor(filteredPnl)}`}>
          {fmtMoney(filteredPnl, currency)}
        </span>
      </p>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<BookOpenText className="h-10 w-10" />}
          title="No trades match your filters"
          description="Log your first trade to start building the journal — every trade needs an entry, a stop loss and a reason."
          action={
            <Button onClick={() => openTradeForm()}>
              <Plus className="h-4 w-4" /> New trade
            </Button>
          }
        />
      ) : (
        <div className="rounded-xl border border-border/60 overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Date</TableHead>
                <TableHead>Symbol</TableHead>
                <TableHead>Side</TableHead>
                <TableHead className="hidden md:table-cell">Strategy</TableHead>
                <TableHead className="hidden lg:table-cell text-right">Entry</TableHead>
                <TableHead className="hidden lg:table-cell text-right">Exit</TableHead>
                <TableHead className="hidden xl:table-cell text-right">Size</TableHead>
                <TableHead className="text-right">Net PnL</TableHead>
                <TableHead className="text-right">R</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="hidden sm:table-cell">Mood</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {pageRows.map((t) => (
                <TableRow
                  key={t.id}
                  className="cursor-pointer"
                  onClick={() => openDetail(t.id)}
                >
                  <TableCell className="whitespace-nowrap text-muted-foreground text-xs">
                    {fmtDate(t.closedAt ?? t.openedAt)}
                  </TableCell>
                  <TableCell className="font-mono font-medium">{t.symbol}</TableCell>
                  <TableCell><DirectionBadge direction={t.direction} /></TableCell>
                  <TableCell className="hidden md:table-cell text-xs text-muted-foreground">
                    {t.strategy?.name ?? "—"}
                  </TableCell>
                  <TableCell className="hidden lg:table-cell text-right font-mono text-xs">
                    {fmtPrice(t.entryPrice)}
                  </TableCell>
                  <TableCell className="hidden lg:table-cell text-right font-mono text-xs">
                    {t.avgExitPrice ? fmtPrice(t.avgExitPrice) : "—"}
                  </TableCell>
                  <TableCell className="hidden xl:table-cell text-right font-mono text-xs">
                    {fmtQty(t.quantity)}
                  </TableCell>
                  <TableCell className={`text-right font-mono font-medium ${pnlColor(t.netPnl)}`}>
                    {t.status === "CLOSED" ? fmtMoney(t.netPnl ?? 0, currency) : "—"}
                  </TableCell>
                  <TableCell className={`text-right font-mono ${pnlColor(t.rMultiple)}`}>
                    {t.status === "CLOSED" && t.rMultiple !== null ? fmtR(t.rMultiple) : "—"}
                  </TableCell>
                  <TableCell><StatusBadge status={t.status} /></TableCell>
                  <TableCell className="hidden sm:table-cell text-lg leading-none" title={t.emotionBeforeTag ?? ""}>
                    {t.emotionBeforeTag ? EMOTION_EMOJI[t.emotionBeforeTag] ?? "" : ""}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {totalPages > 1 && (
        <div className="flex items-center justify-between text-sm">
          <Button
            variant="outline"
            size="sm"
            disabled={page === 0}
            onClick={() => setPage((p) => p - 1)}
          >
            Previous
          </Button>
          <span className="text-muted-foreground">
            Page {page + 1} / {totalPages}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={page >= totalPages - 1}
            onClick={() => setPage((p) => p + 1)}
          >
            Next
          </Button>
        </div>
      )}
    </div>
  );
}
