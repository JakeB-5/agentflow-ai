import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { initializeDatabase } from "@/lib/db-schema";
import { validateApiKey, ApiKeyError } from "@/lib/api-key";

let initialized = false;

function ensureInit() {
  if (!initialized) {
    initializeDatabase();
    initialized = true;
  }
}

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ agentId: string }> }
) {
  try {
    ensureInit();
    const { agentId } = await params;
    const db = getDb();

    const agent = db.prepare(`
      SELECT
        a.*,
        COUNT(t.id) as trace_count,
        AVG(t.latency_ms) as avg_latency_ms,
        AVG(t.total_cost_usd) as avg_cost_usd,
        CASE WHEN COUNT(t.id) > 0
          THEN CAST(SUM(CASE WHEN t.status = 'completed' THEN 1 ELSE 0 END) AS REAL) / COUNT(t.id)
          ELSE NULL
        END as success_rate
      FROM agents a
      LEFT JOIN traces t ON t.agent_id = a.id
      WHERE a.id = ? AND a.deleted_at IS NULL
      GROUP BY a.id
    `).get(agentId);

    if (!agent) {
      return NextResponse.json({ error: "Agent not found" }, { status: 404 });
    }

    return NextResponse.json(agent);
  } catch (err) {
    console.error("[agents/id GET] Error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

const PatchAgentSchema = z.object({
  description: z.string().optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
});

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ agentId: string }> }
) {
  try {
    ensureInit();

    try {
      validateApiKey(request);
    } catch (err) {
      if (err instanceof ApiKeyError) {
        return NextResponse.json({ error: err.message }, { status: err.statusCode });
      }
      throw err;
    }

    const { agentId } = await params;
    const body = await request.json();
    const parsed = PatchAgentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Validation error", details: parsed.error.issues }, { status: 400 });
    }

    const db = getDb();
    const updates: string[] = [];
    const values: unknown[] = [];

    if (parsed.data.description !== undefined) {
      updates.push("description = ?");
      values.push(parsed.data.description);
    }
    if (parsed.data.metadata !== undefined) {
      updates.push("metadata = ?");
      values.push(JSON.stringify(parsed.data.metadata));
    }

    if (updates.length === 0) {
      return NextResponse.json({ error: "No fields to update" }, { status: 400 });
    }

    values.push(agentId);
    db.prepare(`UPDATE agents SET ${updates.join(", ")} WHERE id = ?`).run(...values);

    const agent = db.prepare("SELECT * FROM agents WHERE id = ?").get(agentId);
    if (!agent) {
      return NextResponse.json({ error: "Agent not found" }, { status: 404 });
    }

    return NextResponse.json(agent);
  } catch (err) {
    console.error("[agents/id PATCH] Error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ agentId: string }> }
) {
  try {
    ensureInit();

    try {
      validateApiKey(request);
    } catch (err) {
      if (err instanceof ApiKeyError) {
        return NextResponse.json({ error: err.message }, { status: err.statusCode });
      }
      throw err;
    }

    const { agentId } = await params;
    const db = getDb();
    const result = db.prepare(
      "UPDATE agents SET deleted_at = datetime('now') WHERE id = ? AND deleted_at IS NULL"
    ).run(agentId);

    if (result.changes === 0) {
      return NextResponse.json({ error: "Agent not found" }, { status: 404 });
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("[agents/id DELETE] Error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
