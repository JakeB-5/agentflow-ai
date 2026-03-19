"use client";

import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Cell,
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import type { CostBreakdown } from "@/types/analytics";

const COLORS = ["#60a5fa", "#34d399", "#a78bfa", "#fb923c", "#f472b6", "#facc15"];

interface CostBreakdownProps {
  data?: CostBreakdown;
  isLoading: boolean;
  title?: string;
}

export function CostBreakdownChart({ data, isLoading, title = "Cost Breakdown" }: CostBreakdownProps) {
  const chartData = data?.breakdown.map((item) => ({
    name: item.group,
    cost: Number(item.cost_usd.toFixed(6)),
    pct: item.percentage.toFixed(1),
  })) ?? [];

  return (
    <Card className="bg-slate-900 border-slate-800">
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-medium text-slate-300">{title}</CardTitle>
        {data && (
          <p className="text-xs text-slate-500">Total: ${data.total_cost_usd.toFixed(4)}</p>
        )}
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <Skeleton className="h-56 w-full bg-slate-800" />
        ) : (
          <ResponsiveContainer width="100%" height={224}>
            <BarChart data={chartData} layout="vertical" margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" horizontal={false} />
              <XAxis type="number" tick={{ fill: "#64748b", fontSize: 11 }} tickFormatter={(v) => `$${v}`} />
              <YAxis type="category" dataKey="name" tick={{ fill: "#94a3b8", fontSize: 11 }} width={100} />
              <Tooltip
                contentStyle={{ background: "#0f172a", border: "1px solid #1e293b", borderRadius: 6 }}
                labelStyle={{ color: "#94a3b8" }}
                formatter={(v, _name, entry) => [`$${Number(v).toFixed(6)} (${(entry.payload as { pct: string }).pct}%)`, "Cost"]}
              />
              <Bar dataKey="cost" radius={[0, 3, 3, 0]}>
                {chartData.map((_, index) => (
                  <Cell key={index} fill={COLORS[index % COLORS.length]} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        )}
      </CardContent>
    </Card>
  );
}
