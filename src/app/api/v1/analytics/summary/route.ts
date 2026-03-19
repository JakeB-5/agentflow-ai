import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { initializeDatabase } from "@/lib/db-schema";

let initialized = false;

export async function GET(request: NextRequest) {
  try {
    if (!initialized) {
      initializeDatabase();
      initialized = true;
    }

    const db = getDb();
    const { searchParams } = new URL(request.url);

    const from = searchParams.get("from") ?? new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const to = searchParams.get("to") ?? new Date().toISOString().slice(0, 10);

    const project = db.prepare("SELECT id FROM projects LIMIT 1").get() as { id: string } | undefined;
    if (!project) {
      return NextResponse.json({ error: "No project found" }, { status: 404 });
    }

    const rows = db.prepare(`
      SELECT
        date,
        total_traces, successful_traces, error_traces,
        total_tokens, total_cost_usd, avg_latency_ms,
        p50_latency_ms, p95_latency_ms, p99_latency_ms
      FROM daily_stats
      WHERE project_id = ? AND date >= ? AND date <= ?
      ORDER BY date ASC
    `).all(project.id, from, to) as Array<{
      date: string;
      total_traces: number;
      successful_traces: number;
      error_traces: number;
      total_tokens: number;
      total_cost_usd: number;
      avg_latency_ms: number;
      p50_latency_ms: number;
      p95_latency_ms: number;
      p99_latency_ms: number;
    }>;

    const totals = rows.reduce(
      (acc, row) => ({
        total_traces: acc.total_traces + row.total_traces,
        successful_traces: acc.successful_traces + row.successful_traces,
        error_traces: acc.error_traces + row.error_traces,
        total_tokens: acc.total_tokens + row.total_tokens,
        total_cost_usd: acc.total_cost_usd + row.total_cost_usd,
      }),
      { total_traces: 0, successful_traces: 0, error_traces: 0, total_tokens: 0, total_cost_usd: 0 }
    );

    // Weighted average latency
    const weightedLatency = rows.reduce((acc, row) => acc + row.avg_latency_ms * row.total_traces, 0);
    const avgLatencyMs = totals.total_traces > 0 ? weightedLatency / totals.total_traces : 0;

    // Use the last row's percentiles as approximation for the period
    const lastRow = rows[rows.length - 1];
    const p50 = lastRow?.p50_latency_ms ?? 0;
    const p95 = lastRow?.p95_latency_ms ?? 0;
    const p99 = lastRow?.p99_latency_ms ?? 0;

    const daily = rows.map((row) => ({
      date: row.date,
      traces: row.total_traces,
      tokens: row.total_tokens,
      cost_usd: row.total_cost_usd,
      avg_latency_ms: row.avg_latency_ms,
      success_rate: row.total_traces > 0 ? row.successful_traces / row.total_traces : 0,
    }));

    return NextResponse.json({
      period: { from, to },
      ...totals,
      success_rate: totals.total_traces > 0 ? totals.successful_traces / totals.total_traces : 0,
      avg_latency_ms: avgLatencyMs,
      p50_latency_ms: p50,
      p95_latency_ms: p95,
      p99_latency_ms: p99,
      daily,
    });
  } catch (err) {
    console.error("[analytics/summary] Error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
