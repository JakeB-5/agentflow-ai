"use client";

import useSWR from "swr";
import type { AgentWithStats } from "@/types/agent";
import type { PaginatedResponse } from "@/types/api";

const fetcher = (url: string) => fetch(url).then((r) => r.json());

export function useAgents() {
  return useSWR<PaginatedResponse<AgentWithStats>>(
    "/api/v1/agents",
    fetcher,
    { refreshInterval: 30000 }
  );
}

export function useAgent(agentId: string | null) {
  return useSWR<AgentWithStats>(
    agentId ? `/api/v1/agents/${agentId}` : null,
    fetcher
  );
}
