export const MODEL_PRICING: Record<string, { promptPer1k: number; completionPer1k: number }> = {
  "gpt-4o":            { promptPer1k: 0.0025,  completionPer1k: 0.01 },
  "gpt-4o-mini":       { promptPer1k: 0.00015, completionPer1k: 0.0006 },
  "gpt-4-turbo":       { promptPer1k: 0.01,    completionPer1k: 0.03 },
  "gpt-3.5-turbo":     { promptPer1k: 0.0005,  completionPer1k: 0.0015 },
  "claude-opus-4-6":   { promptPer1k: 0.015,   completionPer1k: 0.075 },
  "claude-sonnet-4-6": { promptPer1k: 0.003,   completionPer1k: 0.015 },
  "claude-haiku-4-5":  { promptPer1k: 0.001,   completionPer1k: 0.005 },
};

export const DEFAULT_PRICING = { promptPer1k: 0.002, completionPer1k: 0.008 };

export function computeSpanCost(
  model: string | null | undefined,
  promptTokens: number,
  completionTokens: number
): number {
  const pricing = model ? (MODEL_PRICING[model] ?? DEFAULT_PRICING) : DEFAULT_PRICING;
  return (promptTokens / 1000) * pricing.promptPer1k + (completionTokens / 1000) * pricing.completionPer1k;
}

export const TRACE_STATUS = {
  RUNNING: "running",
  COMPLETED: "completed",
  ERROR: "error",
} as const;

export const SPAN_KIND = {
  LLM: "llm",
  TOOL: "tool",
  AGENT: "agent",
  CHAIN: "chain",
  RETRIEVER: "retriever",
  CUSTOM: "custom",
} as const;

export const DEFAULT_PROJECT_NAME = "Default Project";
export const DEFAULT_PAGE_SIZE = 50;
export const MAX_PAGE_SIZE = 100;
