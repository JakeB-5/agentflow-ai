import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { initializeDatabase } from "@/lib/db-schema";

let initialized = false;

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ traceId: string }> }
) {
  try {
    if (!initialized) {
      initializeDatabase();
      initialized = true;
    }

    const { traceId } = await params;
    const db = getDb();

    const trace = db.prepare(`
      SELECT t.*, a.id as agent_id_val, a.name as agent_name, a.framework as agent_framework
      FROM traces t
      LEFT JOIN agents a ON t.agent_id = a.id
      WHERE t.id = ?
    `).get(traceId) as Record<string, unknown> | undefined;

    if (!trace) {
      return NextResponse.json({ error: "Trace not found" }, { status: 404 });
    }

    const spans = db.prepare(`
      SELECT * FROM spans WHERE trace_id = ? ORDER BY started_at ASC
    `).all(traceId);

    // Parse JSON fields in spans
    const parsedSpans = (spans as Record<string, unknown>[]).map((span) => ({
      ...span,
      input: span.input ? tryParseJson(span.input as string) : null,
      output: span.output ? tryParseJson(span.output as string) : null,
      metadata: span.metadata ? tryParseJson(span.metadata as string) : null,
    }));

    const agent = trace.agent_name ? {
      id: trace.agent_id as string,
      name: trace.agent_name as string,
      framework: trace.agent_framework as string | null,
    } : null;

    return NextResponse.json({
      id: trace.id,
      name: trace.name,
      agent,
      status: trace.status,
      input: trace.input ? tryParseJson(trace.input as string) : null,
      output: trace.output ? tryParseJson(trace.output as string) : null,
      error_message: trace.error_message,
      total_tokens: trace.total_tokens,
      prompt_tokens: trace.prompt_tokens,
      completion_tokens: trace.completion_tokens,
      total_cost_usd: trace.total_cost_usd,
      latency_ms: trace.latency_ms,
      started_at: trace.started_at,
      ended_at: trace.ended_at,
      metadata: trace.metadata ? tryParseJson(trace.metadata as string) : null,
      spans: parsedSpans,
    });
  } catch (err) {
    console.error("[traces/id] Error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

function tryParseJson(value: string): unknown {
  try {
    return JSON.parse(value);
  } catch {
    return value;
  }
}
