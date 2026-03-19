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
    const groupBy = searchParams.get("group_by") ?? "model";

    const project = db.prepare("SELECT id FROM projects LIMIT 1").get() as { id: string } | undefined;
    if (!project) {
      return NextResponse.json({ error: "No project found" }, { status: 404 });
    }

    let rows: Array<{ group_key: string; cost_usd: number; tokens: number }>;

    if (groupBy === "model") {
      rows = db.prepare(`
        SELECT
          COALESCE(s.model, 'unknown') as group_key,
          SUM(s.cost_usd) as cost_usd,
          SUM(s.prompt_tokens + s.completion_tokens) as tokens
        FROM spans s
        JOIN traces t ON s.trace_id = t.id
        WHERE t.project_id = ? AND t.started_at >= ? AND t.started_at < date(?, '+1 day')
          AND s.kind = 'llm'
        GROUP BY s.model
        ORDER BY cost_usd DESC
      `).all(project.id, from, to) as typeof rows;
    } else if (groupBy === "agent") {
      rows = db.prepare(`
        SELECT
          COALESCE(a.name, 'unknown') as group_key,
          SUM(t.total_cost_usd) as cost_usd,
          SUM(t.total_tokens) as tokens
        FROM traces t
        LEFT JOIN agents a ON t.agent_id = a.id
        WHERE t.project_id = ? AND t.started_at >= ? AND t.started_at < date(?, '+1 day')
        GROUP BY t.agent_id
        ORDER BY cost_usd DESC
      `).all(project.id, from, to) as typeof rows;
    } else {
      // group_by=day
      rows = db.prepare(`
        SELECT
          date as group_key,
          total_cost_usd as cost_usd,
          total_tokens as tokens
        FROM daily_stats
        WHERE project_id = ? AND date >= ? AND date <= ?
        ORDER BY date ASC
      `).all(project.id, from, to) as typeof rows;
    }

    const totalCost = rows.reduce((sum, r) => sum + r.cost_usd, 0);

    const breakdown = rows.map((r) => ({
      group: r.group_key,
      cost_usd: r.cost_usd,
      tokens: r.tokens,
      percentage: totalCost > 0 ? (r.cost_usd / totalCost) * 100 : 0,
    }));

    return NextResponse.json({
      period: { from, to },
      total_cost_usd: totalCost,
      breakdown,
    });
  } catch (err) {
    console.error("[analytics/cost] Error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
