import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { initializeDatabase } from "@/lib/db-schema";
import { DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE } from "@/lib/constants";

let initialized = false;

export async function GET(request: NextRequest) {
  try {
    if (!initialized) {
      initializeDatabase();
      initialized = true;
    }

    const db = getDb();
    const { searchParams } = new URL(request.url);

    const page = Math.max(1, parseInt(searchParams.get("page") ?? "1"));
    const limit = Math.min(MAX_PAGE_SIZE, Math.max(1, parseInt(searchParams.get("limit") ?? String(DEFAULT_PAGE_SIZE))));
    const offset = (page - 1) * limit;

    const status = searchParams.get("status");
    const agentId = searchParams.get("agent_id");
    const from = searchParams.get("from");
    const to = searchParams.get("to");
    const search = searchParams.get("search");

    const conditions: string[] = [];
    const params: unknown[] = [];

    // Get default project
    const project = db.prepare("SELECT id FROM projects LIMIT 1").get() as { id: string } | undefined;
    if (!project) {
      return NextResponse.json({ data: [], pagination: { page, limit, total: 0, total_pages: 0 } });
    }

    conditions.push("t.project_id = ?");
    params.push(project.id);

    if (status) {
      conditions.push("t.status = ?");
      params.push(status);
    }
    if (agentId) {
      conditions.push("t.agent_id = ?");
      params.push(agentId);
    }
    if (from) {
      conditions.push("t.started_at >= ?");
      params.push(from);
    }
    if (to) {
      conditions.push("t.started_at <= ?");
      params.push(to);
    }
    if (search) {
      conditions.push("t.name LIKE ?");
      params.push(`%${search}%`);
    }

    const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";

    const total = (db.prepare(`
      SELECT COUNT(*) as count FROM traces t ${where}
    `).get(...params) as { count: number }).count;

    const rows = db.prepare(`
      SELECT
        t.id, t.name, a.name as agent_name, t.status,
        t.total_tokens, t.total_cost_usd, t.latency_ms, t.started_at,
        (SELECT COUNT(*) FROM spans s WHERE s.trace_id = t.id) as span_count
      FROM traces t
      LEFT JOIN agents a ON t.agent_id = a.id
      ${where}
      ORDER BY t.started_at DESC
      LIMIT ? OFFSET ?
    `).all(...params, limit, offset);

    return NextResponse.json({
      data: rows,
      pagination: {
        page,
        limit,
        total,
        total_pages: Math.ceil(total / limit),
      },
    });
  } catch (err) {
    console.error("[traces] Error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
