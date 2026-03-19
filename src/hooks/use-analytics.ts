"use client";

import useSWR from "swr";
import type { AnalyticsSummary, CostBreakdown } from "@/types/analytics";

const fetcher = (url: string) => fetch(url).then((r) => r.json());

export function useAnalyticsSummary(from?: string, to?: string) {
  const params = new URLSearchParams();
  if (from) params.set("from", from);
  if (to) params.set("to", to);
  const qs = params.toString();
  const url = `/api/v1/analytics/summary${qs ? `?${qs}` : ""}`;
  return useSWR<AnalyticsSummary>(url, fetcher, { refreshInterval: 30000 });
}

export function useCostBreakdown(groupBy: "agent" | "model" = "agent", from?: string, to?: string) {
  const params = new URLSearchParams();
  params.set("group_by", groupBy);
  if (from) params.set("from", from);
  if (to) params.set("to", to);
  const url = `/api/v1/analytics/cost?${params.toString()}`;
  return useSWR<CostBreakdown>(url, fetcher, { refreshInterval: 30000 });
}
