import { Suspense } from "react";

import { PageHeader } from "@/components/page-header";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { countTrades } from "@/lib/queries/trades";

export default function DashboardPage() {
  return (
    <>
      <PageHeader
        title="Dashboard"
        description="Balance, open risk, daily loss limit and recent performance."
      />

      <Suspense fallback={<StatsSkeleton />}>
        <TradeCounts />
      </Suspense>

      <Card>
        <CardHeader>
          <CardTitle>Phase 5 — dashboard data</CardTitle>
          <CardDescription>
            Live balance, equity curve, open trades and discipline warnings are
            wired up once the analytics functions land.
          </CardDescription>
        </CardHeader>
      </Card>
    </>
  );
}

async function TradeCounts() {
  const counts = await countTrades();

  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <StatCard label="Trades" value={String(counts.total)} />
      <StatCard label="Open" value={String(counts.open)} />
      <StatCard label="Closed" value={String(counts.closed)} />
      <StatCard label="Balance" value="—" />
    </div>
  );
}

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-sm font-medium text-muted-foreground">
          {label}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <p className="text-2xl font-semibold tabular-nums">{value}</p>
      </CardContent>
    </Card>
  );
}

function StatsSkeleton() {
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {Array.from({ length: 4 }).map((_, i) => (
        <Skeleton key={i} className="h-28 w-full rounded-xl" />
      ))}
    </div>
  );
}
