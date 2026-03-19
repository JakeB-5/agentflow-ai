import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { ulid } from "ulid";
import { validateApiKey, ApiKeyError } from "@/lib/api-key";
import { getDb } from "@/lib/db";
import { initializeDatabase } from "@/lib/db-schema";
import { computeSpanCost } from "@/lib/constants";
import { emitEvent } from "@/lib/sse";

const SpanSchema = z.object({
  id: z.string(),
  parent_span_id: z.string().nullable().optional(),
  name: z.string(),
  kind: z.enum(["llm", "tool", "agent", "chain", "retriever", "custom"]),
  status: z.enum(["completed", "error"]).default("completed"),
  input: z.unknown().optional(),
  output: z.unknown().optional(),
  error_message: z.string().nullable().optional(),
  model: z.string().nullable().optional(),
  prompt_tokens: z.number().int().default(0),
  completion_tokens: z.number().int().default(0),
  started_at: z.string(),
  ended_at: z.string().nullable().optional(),
  metadata: z.record(z.string(), z.unknown()).default({}),
});

const TraceSchema = z.object({
  id: z.string(),
  name: z.string(),
  status: z.enum(["completed", "error"]),
  input: z.unknown().optional(),
  output: z.unknown().optional(),
  error_message: z.string().nullable().optional(),
  started_at: z.string(),
  ended_at: z.string().nullable().optional(),
  metadata: z.record(z.string(), z.unknown()).default({}),
});

const IngestSchema = z.object({
  agent_name: z.string(),
  agent_framework: z.string().nullable().optional(),
  trace: TraceSchema,
  spans: z.array(SpanSchema),
});

// Initialize DB on first request
let initialized = false;

export async function POST(request: NextRequest) {
  try {
    if (!initialized) {
      initializeDatabase();
      initialized = true;
    }

    let project: { id: string; name: string };
    try {
      project = validateApiKey(request);
    } catch (err) {
      if (err instanceof ApiKeyError) {
        return NextResponse.json({ error: err.message }, { status: err.statusCode });
      }
      throw err;
    }

    const body = await request.json();
    const parsed = IngestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation error", details: parsed.error.issues },
        { status: 400 }
      );
    }

    const { agent_name, agent_framework, trace, spans } = parsed.data;
    const db = getDb();

    // Upsert agent
    const existingAgent = db
      .prepare("SELECT id FROM agents WHERE project_id = ? AND name = ?")
      .get(project.id, agent_name) as { id: string } | undefined;

    let agentId: string;
    if (existingAgent) {
      agentId = existingAgent.id;
      db.prepare(
        "UPDATE agents SET last_seen_at = datetime('now'), framework = COALESCE(?, framework) WHERE id = ?"
      ).run(agent_framework ?? null, agentId);
    } else {
      agentId = ulid();
      db.prepare(
        "INSERT INTO agents (id, project_id, name, framework) VALUES (?, ?, ?, ?)"
      ).run(agentId, project.id, agent_name, agent_framework ?? null);
    }

    // Compute span costs and trace totals
    let totalPromptTokens = 0;
    let totalCompletionTokens = 0;
    let totalCostUsd = 0;

    const processedSpans = spans.map((span) => {
      const promptTokens = span.prompt_tokens ?? 0;
      const completionTokens = span.completion_tokens ?? 0;
      const costUsd = computeSpanCost(span.model, promptTokens, completionTokens);

      if (span.kind === "llm") {
        totalPromptTokens += promptTokens;
        totalCompletionTokens += completionTokens;
        totalCostUsd += costUsd;
      }

      let latencyMs: number | null = null;
      if (span.started_at && span.ended_at) {
        latencyMs = new Date(span.ended_at).getTime() - new Date(span.started_at).getTime();
      }

      return { ...span, promptTokens, completionTokens, costUsd, latencyMs };
    });

    let traceLatencyMs: number | null = null;
    if (trace.started_at && trace.ended_at) {
      traceLatencyMs = new Date(trace.ended_at).getTime() - new Date(trace.started_at).getTime();
    }

    const totalTokens = totalPromptTokens + totalCompletionTokens;
    const traceDate = trace.started_at.slice(0, 10); // YYYY-MM-DD

    // Insert trace + spans in transaction, update daily_stats
    const insertAll = db.transaction(() => {
      db.prepare(`
        INSERT INTO traces (
          id, project_id, agent_id, name, status, input, output, error_message,
          total_tokens, prompt_tokens, completion_tokens, total_cost_usd,
          latency_ms, started_at, ended_at, metadata
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        trace.id,
        project.id,
        agentId,
        trace.name,
        trace.status,
        trace.input ? JSON.stringify(trace.input) : null,
        trace.output ? JSON.stringify(trace.output) : null,
        trace.error_message ?? null,
        totalTokens,
        totalPromptTokens,
        totalCompletionTokens,
        totalCostUsd,
        traceLatencyMs,
        trace.started_at,
        trace.ended_at ?? null,
        Object.keys(trace.metadata).length ? JSON.stringify(trace.metadata) : null
      );

      const insertSpan = db.prepare(`
        INSERT INTO spans (
          id, trace_id, parent_span_id, name, kind, status,
          input, output, error_message, model,
          prompt_tokens, completion_tokens, cost_usd,
          started_at, ended_at, latency_ms, metadata
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);

      for (const span of processedSpans) {
        insertSpan.run(
          span.id,
          trace.id,
          span.parent_span_id ?? null,
          span.name,
          span.kind,
          span.status,
          span.input ? JSON.stringify(span.input) : null,
          span.output ? JSON.stringify(span.output) : null,
          span.error_message ?? null,
          span.model ?? null,
          span.promptTokens,
          span.completionTokens,
          span.costUsd,
          span.started_at,
          span.ended_at ?? null,
          span.latencyMs,
          Object.keys(span.metadata).length ? JSON.stringify(span.metadata) : null
        );
      }

      // Upsert daily_stats
      const existingStat = db
        .prepare("SELECT id, total_traces, successful_traces, error_traces, total_tokens, total_cost_usd, avg_latency_ms FROM daily_stats WHERE project_id = ? AND date = ?")
        .get(project.id, traceDate) as {
          id: string;
          total_traces: number;
          successful_traces: number;
          error_traces: number;
          total_tokens: number;
          total_cost_usd: number;
          avg_latency_ms: number;
        } | undefined;

      if (existingStat) {
        const newTotal = existingStat.total_traces + 1;
        const newSuccessful = existingStat.successful_traces + (trace.status === "completed" ? 1 : 0);
        const newError = existingStat.error_traces + (trace.status === "error" ? 1 : 0);
        const newTokens = existingStat.total_tokens + totalTokens;
        const newCost = existingStat.total_cost_usd + totalCostUsd;
        // Rolling average for latency
        const newAvgLatency = traceLatencyMs != null
          ? (existingStat.avg_latency_ms * existingStat.total_traces + traceLatencyMs) / newTotal
          : existingStat.avg_latency_ms;

        db.prepare(`
          UPDATE daily_stats SET
            total_traces = ?, successful_traces = ?, error_traces = ?,
            total_tokens = ?, total_cost_usd = ?, avg_latency_ms = ?
          WHERE id = ?
        `).run(newTotal, newSuccessful, newError, newTokens, newCost, newAvgLatency, existingStat.id);
      } else {
        db.prepare(`
          INSERT INTO daily_stats (id, project_id, date, total_traces, successful_traces, error_traces, total_tokens, total_cost_usd, avg_latency_ms)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
          ulid(),
          project.id,
          traceDate,
          1,
          trace.status === "completed" ? 1 : 0,
          trace.status === "error" ? 1 : 0,
          totalTokens,
          totalCostUsd,
          traceLatencyMs ?? 0
        );
      }
    });

    insertAll();

    // Emit SSE events
    emitEvent("trace:created", {
      trace_id: trace.id,
      name: trace.name,
      agent_name,
      started_at: trace.started_at,
    });

    emitEvent("trace:completed", {
      trace_id: trace.id,
      status: trace.status,
      latency_ms: traceLatencyMs,
      total_cost_usd: totalCostUsd,
    });

    // Emit updated daily metrics
    const todayStats = db
      .prepare("SELECT total_traces, total_cost_usd, avg_latency_ms, successful_traces FROM daily_stats WHERE project_id = ? AND date = ?")
      .get(project.id, traceDate) as {
        total_traces: number;
        total_cost_usd: number;
        avg_latency_ms: number;
        successful_traces: number;
      } | undefined;

    if (todayStats) {
      emitEvent("metrics:updated", {
        total_traces_today: todayStats.total_traces,
        cost_today_usd: todayStats.total_cost_usd,
        avg_latency_ms: todayStats.avg_latency_ms,
        success_rate: todayStats.total_traces > 0
          ? todayStats.successful_traces / todayStats.total_traces
          : 0,
      });
    }

    return NextResponse.json({ success: true, trace_id: trace.id });
  } catch (err) {
    console.error("[ingest] Error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
