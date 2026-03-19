export interface DailyMetric {
  date: string;
  traces: number;
  tokens: number;
  cost_usd: number;
  avg_latency_ms: number;
  success_rate: number;
}

export interface AnalyticsSummary {
  period: { from: string; to: string };
  total_traces: number;
  successful_traces: number;
  error_traces: number;
  success_rate: number;
  total_tokens: number;
  total_cost_usd: number;
  avg_latency_ms: number;
  p50_latency_ms: number;
  p95_latency_ms: number;
  p99_latency_ms: number;
  daily: DailyMetric[];
}

export interface CostBreakdownItem {
  group: string;
  cost_usd: number;
  tokens: number;
  percentage: number;
}

export interface CostBreakdown {
  period: { from: string; to: string };
  total_cost_usd: number;
  breakdown: CostBreakdownItem[];
}
