"use client";

import { useState } from "react";
import { useJournal } from "./store";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { FieldLabel } from "./ui-bits";
import {
  createStrategy,
  updateStrategy,
  deleteStrategy,
  createTag,
  deleteTag,
  loadDemoData,
  clearAllTrades,
} from "@/actions/settings-actions";
import { toast } from "sonner";
import { Loader2, Plus, Pencil, Trash2, Download, Database, Tags, ListChecks } from "lucide-react";

interface StrategyForm {
  id?: number;
  name: string;
  description: string;
  rules: string;
}

export function SettingsView() {
  const { data, refresh } = useJournal();
  const [stratOpen, setStratOpen] = useState(false);
  const [strat, setStrat] = useState<StrategyForm>({ name: "", description: "", rules: "" });
  const [stratSaving, setStratSaving] = useState(false);
  const [tagName, setTagName] = useState("");
  const [tagSaving, setTagSaving] = useState(false);

  const currency = data?.settings?.currency ?? "USDT";

  async function saveStrategy() {
    if (!strat.name.trim()) return toast.error("Name is required");
    setStratSaving(true);
    try {
      const payload = { name: strat.name.trim(), description: strat.description || null, rules: strat.rules || null };
      const res = strat.id ? await updateStrategy(strat.id, payload) : await createStrategy(payload);
      if (!res.ok) throw new Error(res.error);
      toast.success(strat.id ? "Strategy updated" : "Strategy created");
      setStratOpen(false);
      await refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed");
    } finally {
      setStratSaving(false);
    }
  }

  async function addTag() {
    if (!tagName.trim()) return toast.error("Tag name required");
    setTagSaving(true);
    try {
      const res = await createTag({ name: tagName.trim() });
      if (!res.ok) throw new Error(res.error);
      setTagName("");
      await refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed");
    } finally {
      setTagSaving(false);
    }
  }

  function exportJson() {
    if (!data) return;
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `journal-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("JSON backup downloaded");
  }

  async function handleDemo() {
    const res = await loadDemoData();
    if (!res.ok) return toast.error(res.error);
    toast.success("Demo journal loaded");
    await refresh();
  }

  async function handleClearTrades() {
    await clearAllTrades();
    toast.success("All trades deleted");
    await refresh();
  }

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      {/* Strategies */}
      <Card className="bg-card/60">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2 text-base">
              <ListChecks className="h-4 w-4 text-muted-foreground" /> Strategies
            </CardTitle>
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                setStrat({ name: "", description: "", rules: "" });
                setStratOpen(true);
              }}
            >
              <Plus className="h-4 w-4" /> Add
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-2">
          {(data?.strategies ?? []).length === 0 && (
            <p className="py-4 text-center text-sm text-muted-foreground">
              No strategies yet. Define your setups and their rules — they feed the pre-trade checklist.
            </p>
          )}
          {(data?.strategies ?? []).map((s) => (
            <div key={s.id} className="group rounded-lg border border-border/60 p-3">
              <div className="flex items-center gap-2">
                <span className="font-medium">{s.name}</span>
                <Badge variant="outline" className="text-[11px] text-muted-foreground">
                  {(data?.trades ?? []).filter((t) => t.strategyId === s.id).length} trades
                </Badge>
                <div className="ml-auto flex gap-1 opacity-0 transition-opacity group-hover:opacity-100">
                  <Button
                    size="icon"
                    variant="ghost"
                    className="h-7 w-7"
                    onClick={() => {
                      setStrat({ id: s.id, name: s.name, description: s.description ?? "", rules: s.rules ?? "" });
                      setStratOpen(true);
                    }}
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    className="h-7 w-7 hover:text-red-400"
                    onClick={async () => {
                      await deleteStrategy(s.id);
                      toast.success("Strategy deleted");
                      await refresh();
                    }}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
              {s.description && <p className="mt-1 text-xs text-muted-foreground">{s.description}</p>}
              {s.rules && (
                <details className="mt-1.5">
                  <summary className="cursor-pointer text-xs text-primary/80">Rules (checklist)</summary>
                  <pre className="mt-1 whitespace-pre-wrap text-xs text-muted-foreground">{s.rules}</pre>
                </details>
              )}
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Tags + data */}
      <div className="space-y-5">
        <Card className="bg-card/60">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <Tags className="h-4 w-4 text-muted-foreground" /> Tags
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex gap-2">
              <Input
                placeholder="New tag name…"
                value={tagName}
                onChange={(e) => setTagName(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && addTag()}
              />
              <Button variant="outline" onClick={addTag} disabled={tagSaving}>
                {tagSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />} Add
              </Button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(data?.tags ?? []).length === 0 && (
                <p className="text-sm text-muted-foreground">No tags yet — e.g. &quot;A+ setup&quot;, &quot;news trade&quot;, &quot;asia session&quot;.</p>
              )}
              {(data?.tags ?? []).map((t) => (
                <Badge key={t.id} variant="outline" className="gap-1.5 py-1.5 pl-3 text-sm">
                  {t.name}
                  <button
                    className="text-muted-foreground hover:text-red-400"
                    onClick={async () => {
                      await deleteTag(t.id);
                      await refresh();
                    }}
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </Badge>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card className="bg-card/60">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <Database className="h-4 w-4 text-muted-foreground" /> Data
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <Button variant="outline" onClick={exportJson}>
                <Download className="h-4 w-4" /> Export JSON
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  const blob = new Blob(
                    [JSON.stringify({ settings: data?.settings, cashFlows: data?.cashFlows, strategies: data?.strategies, tags: data?.tags, dailyLogs: data?.dailyLogs, reviews: data?.reviews }, null, 2)],
                    { type: "application/json" }
                  );
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement("a");
                  a.href = url;
                  a.download = `journal-config-${new Date().toISOString().slice(0, 10)}.json`;
                  a.click();
                  URL.revokeObjectURL(url);
                  toast.success("Config exported");
                }}
              >
                <Download className="h-4 w-4" /> Export config
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              Full backup includes every trade, check-in, log and setting. The SQLite file itself lives at{" "}
              <code className="rounded bg-secondary px-1 py-0.5 font-mono text-[11px]">db/custom.db</code> — copy it for a raw backup.
            </p>
            <div className="rounded-lg border border-amber-500/30 bg-amber-500/5 p-3">
              <p className="mb-2 text-xs font-medium text-amber-400">Sample & danger zone</p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <Button variant="outline" size="sm" onClick={handleDemo} disabled={(data?.trades.length ?? 0) > 0}>
                  Load demo data
                </Button>
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button variant="outline" size="sm" className="text-red-400 hover:text-red-300" disabled={(data?.trades.length ?? 0) === 0}>
                      <Trash2 className="h-4 w-4" /> Delete all trades
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Delete every trade?</AlertDialogTitle>
                      <AlertDialogDescription>
                        This removes all trades and their check-ins permanently. Settings, strategies and logs are kept. Export a JSON backup first if in doubt.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Cancel</AlertDialogCancel>
                      <AlertDialogAction className="bg-red-600 hover:bg-red-700" onClick={handleClearTrades}>
                        Delete everything
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </div>
              {(data?.trades.length ?? 0) > 0 && (
                <p className="mt-2 text-[11px] text-muted-foreground">
                  Demo data can only be loaded into an empty journal ({data?.trades.length} trades exist).
                </p>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Strategy dialog */}
      <Dialog open={stratOpen} onOpenChange={setStratOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{strat.id ? "Edit strategy" : "New strategy"}</DialogTitle>
            <DialogDescription>
              Rules become extra items in the pre-trade checklist for trades using this strategy.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <FieldLabel>Name *</FieldLabel>
              <Input value={strat.name} onChange={(e) => setStrat((s) => ({ ...s, name: e.target.value }))} placeholder="Breakout" />
            </div>
            <div>
              <FieldLabel>Description</FieldLabel>
              <Input value={strat.description} onChange={(e) => setStrat((s) => ({ ...s, description: e.target.value }))} placeholder="Trade breaks of key levels with volume" />
            </div>
            <div>
              <FieldLabel hint="one per line">Entry rules</FieldLabel>
              <Textarea
                rows={5}
                value={strat.rules}
                onChange={(e) => setStrat((s) => ({ ...s, rules: e.target.value }))}
                placeholder={"1. Level clearly defined on 4h\n2. Volume spike on the break\n3. Retest holds"}
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setStratOpen(false)}>
                Cancel
              </Button>
              <Button onClick={saveStrategy} disabled={stratSaving}>
                {stratSaving && <Loader2 className="h-4 w-4 animate-spin" />} Save
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
