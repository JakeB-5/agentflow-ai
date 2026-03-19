"use client";

import { useAnalyticsSummary } from "@/hooks/use-analytics";
import { useTraces } from "@/hooks/use-traces";
import { MetricsCards } from "@/components/dashboard/metrics-cards";
import { LatencyChart } from "@/components/dashboard/latency-chart";
import { TokenUsageChart } from "@/components/dashboard/token-usage-chart";
import { CostChart } from "@/components/dashboard/cost-chart";
import { RecentTraces } from "@/components/dashboard/recent-traces";
import { subDays, formatISO } from "date-fns";

export default function DashboardPage() {
  const from = formatISO(subDays(new Date(), 7), { representation: "date" });
  const to = formatISO(new Date(), { representation: "date" });

  const { data: analytics, isLoading: analyticsLoading } = useAnalyticsSummary(from, to);
  const { data: traces, isLoading: tracesLoading } = useTraces({ limit: 10 });

  return (
    <div className="space-y-6">
      <MetricsCards data={analytics} isLoading={analyticsLoading} />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <LatencyChart data={analytics} isLoading={analyticsLoading} />
        <TokenUsageChart data={analytics} isLoading={analyticsLoading} />
        <CostChart data={analytics} isLoading={analyticsLoading} />
      </div>
      <RecentTraces traces={traces?.data} isLoading={tracesLoading} />
    </div>
  );
}
