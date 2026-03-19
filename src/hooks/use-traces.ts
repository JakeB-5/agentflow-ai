"use client";

import useSWR from "swr";
import type { PaginatedResponse } from "@/types/api";
import type { TraceWithAgent, TraceDetail } from "@/types/trace";

const fetcher = (url: string) => fetch(url).then((r) => r.json());

export interface TraceFilters {
  status?: string;
  agent_id?: string;
  from?: string;
  to?: string;
  search?: string;
  page?: number;
  limit?: number;
}

export function useTraces(filters: TraceFilters = {}) {
  const params = new URLSearchParams();
  if (filters.status) params.set("status", filters.status);
  if (filters.agent_id) params.set("agent_id", filters.agent_id);
  if (filters.from) params.set("from", filters.from);
  if (filters.to) params.set("to", filters.to);
  if (filters.search) params.set("search", filters.search);
  if (filters.page) params.set("page", String(filters.page));
  if (filters.limit) params.set("limit", String(filters.limit));

  const qs = params.toString();
  const url = `/api/v1/traces${qs ? `?${qs}` : ""}`;

  return useSWR<PaginatedResponse<TraceWithAgent>>(url, fetcher, {
    refreshInterval: 10000,
  });
}

export function useTrace(traceId: string | null) {
  return useSWR<TraceDetail>(
    traceId ? `/api/v1/traces/${traceId}` : null,
    fetcher
  );
}
