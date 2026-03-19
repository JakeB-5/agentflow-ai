export interface Agent {
  id: string;
  project_id: string;
  name: string;
  framework: string | null;
  description: string | null;
  metadata: unknown | null;
  first_seen_at: string;
  last_seen_at: string;
}

export interface AgentWithStats extends Agent {
  trace_count: number;
  avg_latency_ms: number | null;
  avg_cost_usd: number | null;
  success_rate: number | null;
}
