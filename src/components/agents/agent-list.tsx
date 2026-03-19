"use client";

import { Skeleton } from "@/components/ui/skeleton";
import { AgentCard } from "./agent-card";
import type { AgentWithStats } from "@/types/agent";

interface AgentListProps {
  agents?: AgentWithStats[];
  isLoading: boolean;
}

export function AgentList({ agents, isLoading }: AgentListProps) {
  if (isLoading) {
    return (
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <Skeleton key={i} className="h-48 bg-slate-800 rounded-lg" />
        ))}
      </div>
    );
  }

  if (!agents?.length) {
    return (
      <div className="py-16 text-center text-slate-500 text-sm">
        No agents registered yet
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {agents.map((agent) => (
        <AgentCard key={agent.id} agent={agent} />
      ))}
    </div>
  );
}
