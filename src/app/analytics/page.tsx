"use client";

import { useState } from "react";
import { subDays, formatISO } from "date-fns";
import { useAnalyticsSummary, useCostBreakdown } from "@/hooks/use-analytics";
import { DateRangePicker } from "@/components/analytics/date-range-picker";
import { CostBreakdownChart } from "@/components/analytics/cost-breakdown";
import { ModelUsageChart } from "@/components/analytics/model-usage-chart";
import { MetricsCards } from "@/components/dashboard/metrics-cards";

export default function AnalyticsPage() {
  const today = formatISO(new Date(), { representation: "date" });
  const [from, setFrom] = useState(formatISO(subDays(new Date(), 7), { representation: "date" }));
  const [to, setTo] = useState(today);

  const { data: summary, isLoading: summaryLoading } = useAnalyticsSummary(from, to);
  const { data: costByAgent, isLoading: costLoading } = useCostBreakdown("agent", from, to);
  const { data: costByModel, isLoading: modelLoading } = useCostBreakdown("model", from, to);

  return (
    <div className="space-y-6">
      <DateRangePicker from={from} to={to} onChange={(f, t) => { setFrom(f); setTo(t); }} />
      <MetricsCards data={summary} isLoading={summaryLoading} />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <CostBreakdownChart data={costByAgent} isLoading={costLoading} title="Cost by Agent" />
        <CostBreakdownChart data={costByModel} isLoading={modelLoading} title="Cost by Model" />
      </div>
      <ModelUsageChart data={summary} isLoading={summaryLoading} />
    </div>
  );
}
