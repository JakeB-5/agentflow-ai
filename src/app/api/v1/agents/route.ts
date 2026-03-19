import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { ulid } from "ulid";
import { getDb } from "@/lib/db";
import { initializeDatabase } from "@/lib/db-schema";
import { validateApiKey, ApiKeyError } from "@/lib/api-key";
import { DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE } from "@/lib/constants";

let initialized = false;

function ensureInit() {
  if (!initialized) {
    initializeDatabase();
    initialized = true;
  }
}

export async function GET(request: NextRequest) {
  try {
    ensureInit();
    const db = getDb();
    const { searchParams } = new URL(request.url);

    const page = Math.max(1, parseInt(searchParams.get("page") ?? "1"));
    const limit = Math.min(MAX_PAGE_SIZE, Math.max(1, parseInt(searchParams.get("limit") ?? String(DEFAULT_PAGE_SIZE))));
    const offset = (page - 1) * limit;

    const project = db.prepare("SELECT id FROM projects LIMIT 1").get() as { id: string } | undefined;
    if (!project) {
      return NextResponse.json({ data: [], pagination: { page, limit, total: 0, total_pages: 0 } });
    }

    const total = (db.prepare(
      "SELECT COUNT(*) as count FROM agents WHERE project_id = ? AND deleted_at IS NULL"
    ).get(project.id) as { count: number }).count;

    const rows = db.prepare(`
      SELECT
        a.id, a.name, a.framework, a.description, a.last_seen_at,
        COUNT(t.id) as trace_count,
        AVG(t.latency_ms) as avg_latency_ms,
        AVG(t.total_cost_usd) as avg_cost_usd,
        CASE WHEN COUNT(t.id) > 0
          THEN CAST(SUM(CASE WHEN t.status = 'completed' THEN 1 ELSE 0 END) AS REAL) / COUNT(t.id)
          ELSE NULL
        END as success_rate
      FROM agents a
      LEFT JOIN traces t ON t.agent_id = a.id
      WHERE a.project_id = ? AND a.deleted_at IS NULL
      GROUP BY a.id
      ORDER BY a.last_seen_at DESC
      LIMIT ? OFFSET ?
    `).all(project.id, limit, offset);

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
    console.error("[agents] Error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

const CreateAgentSchema = z.object({
  name: z.string().min(1),
  framework: z.string().optional(),
  description: z.string().optional(),
});

export async function POST(request: NextRequest) {
  try {
    ensureInit();

    let project: { id: string };
    try {
      project = validateApiKey(request);
    } catch (err) {
      if (err instanceof ApiKeyError) {
        return NextResponse.json({ error: err.message }, { status: err.statusCode });
      }
      throw err;
    }

    const body = await request.json();
    const parsed = CreateAgentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Validation error", details: parsed.error.issues }, { status: 400 });
    }

    const db = getDb();
    const id = ulid();

    db.prepare(
      "INSERT INTO agents (id, project_id, name, framework, description) VALUES (?, ?, ?, ?, ?)"
    ).run(id, project.id, parsed.data.name, parsed.data.framework ?? null, parsed.data.description ?? null);

    const agent = db.prepare("SELECT * FROM agents WHERE id = ?").get(id);
    return NextResponse.json(agent, { status: 201 });
  } catch (err) {
    console.error("[agents POST] Error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
