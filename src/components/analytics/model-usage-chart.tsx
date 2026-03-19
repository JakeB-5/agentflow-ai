"use client";

import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import type { AnalyticsSummary } from "@/types/analytics";

interface ModelUsageChartProps {
  data?: AnalyticsSummary;
  isLoading: boolean;
}

export function ModelUsageChart({ data, isLoading }: ModelUsageChartProps) {
  const chartData = data?.daily.map((d) => ({
    date: d.date.slice(5),
    tokens: d.tokens,
    traces: d.traces,
  })) ?? [];

  return (
    <Card className="bg-slate-900 border-slate-800">
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-medium text-slate-300">Daily Activity</CardTitle>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <Skeleton className="h-56 w-full bg-slate-800" />
        ) : (
          <ResponsiveContainer width="100%" height={224}>
            <BarChart data={chartData} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
              <XAxis dataKey="date" tick={{ fill: "#64748b", fontSize: 11 }} />
              <YAxis yAxisId="left" tick={{ fill: "#64748b", fontSize: 11 }} />
              <YAxis yAxisId="right" orientation="right" tick={{ fill: "#64748b", fontSize: 11 }} />
              <Tooltip
                contentStyle={{ background: "#0f172a", border: "1px solid #1e293b", borderRadius: 6 }}
                labelStyle={{ color: "#94a3b8" }}
              />
              <Legend wrapperStyle={{ fontSize: 11, color: "#64748b" }} />
              <Bar yAxisId="left" dataKey="tokens" fill="#818cf8" radius={[3, 3, 0, 0]} name="Tokens" />
              <Bar yAxisId="right" dataKey="traces" fill="#34d399" radius={[3, 3, 0, 0]} name="Traces" />
            </BarChart>
          </ResponsiveContainer>
        )}
      </CardContent>
    </Card>
  );
}
