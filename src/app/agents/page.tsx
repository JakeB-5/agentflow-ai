"use client";

import { useAgents } from "@/hooks/use-agents";
import { AgentList } from "@/components/agents/agent-list";

export default function AgentsPage() {
  const { data, isLoading } = useAgents();

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-xs text-slate-500">
          {data ? `${data.pagination.total} agent${data.pagination.total !== 1 ? "s" : ""} registered` : ""}
        </p>
      </div>
      <AgentList agents={data?.data} isLoading={isLoading} />
    </div>
  );
}
