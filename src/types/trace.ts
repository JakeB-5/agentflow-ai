export type TraceStatus = "running" | "completed" | "error";
export type SpanKind = "llm" | "tool" | "agent" | "chain" | "retriever" | "custom";
export type SpanStatus = "running" | "completed" | "error";

export interface Span {
  id: string;
  trace_id: string;
  parent_span_id: string | null;
  name: string;
  kind: SpanKind;
  status: SpanStatus;
  input: unknown | null;
  output: unknown | null;
  error_message: string | null;
  model: string | null;
  prompt_tokens: number;
  completion_tokens: number;
  cost_usd: number;
  started_at: string;
  ended_at: string | null;
  latency_ms: number | null;
  metadata: unknown | null;
}

export interface Trace {
  id: string;
  project_id: string;
  agent_id: string | null;
  name: string;
  status: TraceStatus;
  input: unknown | null;
  output: unknown | null;
  error_message: string | null;
  total_tokens: number;
  prompt_tokens: number;
  completion_tokens: number;
  total_cost_usd: number;
  latency_ms: number | null;
  started_at: string;
  ended_at: string | null;
  metadata: unknown | null;
}

export interface TraceWithAgent extends Trace {
  agent_name: string | null;
  agent_framework: string | null;
  span_count: number;
}

export interface TraceDetail extends Trace {
  agent: {
    id: string;
    name: string;
    framework: string | null;
  } | null;
  spans: Span[];
}
