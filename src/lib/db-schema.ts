import { getDb } from "./db";
import { ulid } from "ulid";
import { DEFAULT_PROJECT_NAME } from "./constants";

export function initializeDatabase(): void {
  const db = getDb();

  db.exec(`
    CREATE TABLE IF NOT EXISTS projects (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      api_key TEXT NOT NULL UNIQUE,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS agents (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL REFERENCES projects(id),
      name TEXT NOT NULL,
      framework TEXT,
      description TEXT,
      metadata TEXT,
      first_seen_at TEXT NOT NULL DEFAULT (datetime('now')),
      last_seen_at TEXT NOT NULL DEFAULT (datetime('now')),
      deleted_at TEXT
    );

    CREATE INDEX IF NOT EXISTS idx_agents_project_id ON agents(project_id);
    CREATE UNIQUE INDEX IF NOT EXISTS uq_agents_project_name ON agents(project_id, name);

    CREATE TABLE IF NOT EXISTS traces (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL REFERENCES projects(id),
      agent_id TEXT REFERENCES agents(id),
      name TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'running',
      input TEXT,
      output TEXT,
      error_message TEXT,
      total_tokens INTEGER NOT NULL DEFAULT 0,
      prompt_tokens INTEGER NOT NULL DEFAULT 0,
      completion_tokens INTEGER NOT NULL DEFAULT 0,
      total_cost_usd REAL NOT NULL DEFAULT 0.0,
      latency_ms INTEGER,
      started_at TEXT NOT NULL,
      ended_at TEXT,
      metadata TEXT
    );

    CREATE INDEX IF NOT EXISTS idx_traces_project_id ON traces(project_id);
    CREATE INDEX IF NOT EXISTS idx_traces_agent_id ON traces(agent_id);
    CREATE INDEX IF NOT EXISTS idx_traces_started_at ON traces(started_at);
    CREATE INDEX IF NOT EXISTS idx_traces_status ON traces(status);

    CREATE TABLE IF NOT EXISTS spans (
      id TEXT PRIMARY KEY,
      trace_id TEXT NOT NULL REFERENCES traces(id) ON DELETE CASCADE,
      parent_span_id TEXT REFERENCES spans(id),
      name TEXT NOT NULL,
      kind TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'running',
      input TEXT,
      output TEXT,
      error_message TEXT,
      model TEXT,
      prompt_tokens INTEGER DEFAULT 0,
      completion_tokens INTEGER DEFAULT 0,
      cost_usd REAL DEFAULT 0.0,
      started_at TEXT NOT NULL,
      ended_at TEXT,
      latency_ms INTEGER,
      metadata TEXT
    );

    CREATE INDEX IF NOT EXISTS idx_spans_trace_id ON spans(trace_id);
    CREATE INDEX IF NOT EXISTS idx_spans_parent_span_id ON spans(parent_span_id);
    CREATE INDEX IF NOT EXISTS idx_spans_kind ON spans(kind);

    CREATE TABLE IF NOT EXISTS daily_stats (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL REFERENCES projects(id),
      date TEXT NOT NULL,
      total_traces INTEGER NOT NULL DEFAULT 0,
      successful_traces INTEGER NOT NULL DEFAULT 0,
      error_traces INTEGER NOT NULL DEFAULT 0,
      total_tokens INTEGER NOT NULL DEFAULT 0,
      total_cost_usd REAL NOT NULL DEFAULT 0.0,
      avg_latency_ms REAL DEFAULT 0.0,
      p50_latency_ms REAL DEFAULT 0.0,
      p95_latency_ms REAL DEFAULT 0.0,
      p99_latency_ms REAL DEFAULT 0.0
    );

    CREATE UNIQUE INDEX IF NOT EXISTS uq_daily_stats_project_date ON daily_stats(project_id, date);
  `);

  // Auto-create default project if none exists
  const existing = db.prepare("SELECT id FROM projects LIMIT 1").get();
  if (!existing) {
    const apiKey = process.env.AGENTFLOW_API_SECRET ?? `af_proj_${ulid().toLowerCase()}`;
    db.prepare(
      "INSERT INTO projects (id, name, api_key) VALUES (?, ?, ?)"
    ).run(ulid(), DEFAULT_PROJECT_NAME, apiKey);
    console.log(`[db] Created default project with API key: ${apiKey}`);
  }
}
