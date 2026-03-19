"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import type { AnalyticsSummary } from "@/types/analytics";

function fmt(n: number, decimals = 0) {
  return n.toLocaleString("en-US", { maximumFractionDigits: decimals });
}

interface MetricsCardsProps {
  data?: AnalyticsSummary;
  isLoading: boolean;
}

export function MetricsCards({ data, isLoading }: MetricsCardsProps) {
  const cards = [
    {
      title: "Total Traces (24h)",
      value: data ? fmt(data.total_traces) : "—",
      sub: data ? `${fmt(data.success_rate * 100, 1)}% success` : "",
      color: "text-blue-400",
    },
    {
      title: "Avg Latency",
      value: data ? `${fmt(data.avg_latency_ms)} ms` : "—",
      sub: data ? `p95: ${fmt(data.p95_latency_ms)} ms` : "",
      color: "text-amber-400",
    },
    {
      title: "Total Cost (24h)",
      value: data ? `$${data.total_cost_usd.toFixed(4)}` : "—",
      sub: data ? `${fmt(data.total_tokens)} tokens` : "",
      color: "text-emerald-400",
    },
    {
      title: "Success Rate",
      value: data ? `${fmt(data.success_rate * 100, 1)}%` : "—",
      sub: data ? `${fmt(data.error_traces)} errors` : "",
      color:
        data && data.success_rate >= 0.95
          ? "text-emerald-400"
          : data && data.success_rate >= 0.8
          ? "text-amber-400"
          : "text-red-400",
    },
  ];

  return (
    <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
      {cards.map((card) => (
        <Card key={card.title} className="bg-slate-900 border-slate-800">
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-slate-400">
              {card.title}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <>
                <Skeleton className="h-7 w-24 bg-slate-800" />
                <Skeleton className="mt-1 h-4 w-16 bg-slate-800" />
              </>
            ) : (
              <>
                <p className={`text-2xl font-bold ${card.color}`}>{card.value}</p>
                <p className="mt-0.5 text-xs text-slate-500">{card.sub}</p>
              </>
            )}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
