"use client";

import { formatDistanceToNow } from "date-fns";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { AgentWithStats } from "@/types/agent";

interface AgentCardProps {
  agent: AgentWithStats;
}

export function AgentCard({ agent }: AgentCardProps) {
  const successRate = agent.success_rate != null ? (agent.success_rate * 100).toFixed(1) : null;
  const successColor =
    agent.success_rate == null
      ? "text-slate-500"
      : agent.success_rate >= 0.95
      ? "text-emerald-400"
      : agent.success_rate >= 0.8
      ? "text-amber-400"
      : "text-red-400";

  return (
    <Card className="bg-slate-900 border-slate-800 hover:border-slate-700 transition-colors">
      <CardHeader className="pb-2">
        <div className="flex items-start justify-between gap-2">
          <CardTitle className="text-sm font-semibold text-slate-100 truncate">{agent.name}</CardTitle>
          {agent.framework && (
            <span className="inline-flex items-center rounded-full border border-blue-500/20 bg-blue-500/10 px-2 py-0.5 text-xs font-medium text-blue-400 shrink-0">
              {agent.framework}
            </span>
          )}
        </div>
        {agent.description && (
          <p className="text-xs text-slate-500 mt-1 line-clamp-2">{agent.description}</p>
        )}
      </CardHeader>
      <CardContent className="space-y-2">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <p className="text-xs text-slate-500">Traces</p>
            <p className="text-lg font-bold text-slate-200">{agent.trace_count.toLocaleString()}</p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Avg Latency</p>
            <p className="text-lg font-bold text-amber-400">
              {agent.avg_latency_ms != null ? `${Math.round(agent.avg_latency_ms)} ms` : "—"}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Success Rate</p>
            <p className={`text-lg font-bold ${successColor}`}>
              {successRate != null ? `${successRate}%` : "—"}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Avg Cost</p>
            <p className="text-lg font-bold text-emerald-400">
              {agent.avg_cost_usd != null ? `$${agent.avg_cost_usd.toFixed(4)}` : "—"}
            </p>
          </div>
        </div>
        <p className="text-xs text-slate-600 pt-1 border-t border-slate-800">
          Last seen {formatDistanceToNow(new Date(agent.last_seen_at), { addSuffix: true })}
        </p>
      </CardContent>
    </Card>
  );
}
