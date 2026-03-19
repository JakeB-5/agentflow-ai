export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  total_pages: number;
}

export interface PaginatedResponse<T> {
  data: T[];
  pagination: PaginationMeta;
}

export interface SpanPayload {
  id: string;
  parent_span_id?: string | null;
  name: string;
  kind: "llm" | "tool" | "agent" | "chain" | "retriever" | "custom";
  status?: "completed" | "error";
  input?: unknown;
  output?: unknown;
  error_message?: string | null;
  model?: string | null;
  prompt_tokens?: number;
  completion_tokens?: number;
  started_at: string;
  ended_at?: string | null;
  metadata?: Record<string, unknown>;
}

export interface TracePayload {
  id: string;
  name: string;
  status: "completed" | "error";
  input?: unknown;
  output?: unknown;
  error_message?: string | null;
  started_at: string;
  ended_at?: string | null;
  metadata?: Record<string, unknown>;
}

export interface IngestRequest {
  agent_name: string;
  agent_framework?: string | null;
  trace: TracePayload;
  spans: SpanPayload[];
}

export interface IngestResponse {
  success: boolean;
  trace_id: string;
}
