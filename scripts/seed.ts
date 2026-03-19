import Database from "better-sqlite3";
import { ulid } from "ulid";
import path from "path";
import fs from "fs";

const DB_PATH = process.env.DATABASE_PATH ?? "./data/agentflow.db";
const resolvedPath = path.resolve(process.cwd(), DB_PATH);
const dir = path.dirname(resolvedPath);

if (!fs.existsSync(dir)) {
  fs.mkdirSync(dir, { recursive: true });
}

const db = new Database(resolvedPath);
db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");

// Schema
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
    last_seen_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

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

const MODEL_PRICING: Record<string, { promptPer1k: number; completionPer1k: number }> = {
  "gpt-4o":            { promptPer1k: 0.0025,  completionPer1k: 0.01 },
  "gpt-4o-mini":       { promptPer1k: 0.00015, completionPer1k: 0.0006 },
  "claude-sonnet-4-6": { promptPer1k: 0.003,   completionPer1k: 0.015 },
  "claude-haiku-4-5":  { promptPer1k: 0.001,   completionPer1k: 0.005 },
};

function computeCost(model: string, promptTokens: number, completionTokens: number): number {
  const pricing = MODEL_PRICING[model] ?? { promptPer1k: 0.002, completionPer1k: 0.008 };
  return (promptTokens / 1000) * pricing.promptPer1k + (completionTokens / 1000) * pricing.completionPer1k;
}

function randomBetween(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function randomChoice<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function daysAgo(n: number): Date {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d;
}

function isoDate(d: Date): string {
  return d.toISOString();
}

// Clear existing seed data
db.exec("DELETE FROM daily_stats; DELETE FROM spans; DELETE FROM traces; DELETE FROM agents; DELETE FROM projects;");

// Create project
const apiKey = process.env.AGENTFLOW_API_SECRET ?? "af_proj_seed_demo_key_123";
const projectId = ulid();
db.prepare("INSERT INTO projects (id, name, api_key) VALUES (?, ?, ?)").run(
  projectId, "Default Project", apiKey
);
console.log(`Created project: ${projectId} (API key: ${apiKey})`);

// Create agents
const agentDefs = [
  { name: "ResearchAgent", framework: "langgraph", description: "Deep research and summarization agent using LangGraph" },
  { name: "CodeReviewAgent", framework: "crewai", description: "Automated code review agent powered by CrewAI" },
  { name: "CustomerSupportBot", framework: "openai", description: "Customer support automation using OpenAI Agents SDK" },
];

const agents = agentDefs.map((def) => {
  const id = ulid();
  db.prepare(
    "INSERT INTO agents (id, project_id, name, framework, description) VALUES (?, ?, ?, ?, ?)"
  ).run(id, projectId, def.name, def.framework, def.description);
  console.log(`Created agent: ${def.name} (${id})`);
  return { id, ...def };
});

// Trace name templates per agent
const traceNames: Record<string, string[]> = {
  ResearchAgent: ["research_query", "web_search_task", "summarize_topic", "fact_check", "deep_dive_analysis"],
  CodeReviewAgent: ["review_pr", "check_security", "lint_codebase", "suggest_improvements", "detect_bugs"],
  CustomerSupportBot: ["handle_inquiry", "resolve_ticket", "escalate_issue", "answer_faq", "process_refund"],
};

const models = ["gpt-4o", "gpt-4o-mini", "claude-sonnet-4-6", "claude-haiku-4-5"];
const statuses: Array<"completed" | "error"> = ["completed", "completed", "completed", "completed", "error"]; // 80% success

// Track daily stats in memory
const dailyStatsMap = new Map<string, {
  total: number; successful: number; error: number;
  tokens: number; cost: number; latencies: number[];
}>();

const insertTrace = db.prepare(`
  INSERT INTO traces (id, project_id, agent_id, name, status, input, output, error_message, total_tokens, prompt_tokens, completion_tokens, total_cost_usd, latency_ms, started_at, ended_at, metadata)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
`);

const insertSpan = db.prepare(`
  INSERT INTO spans (id, trace_id, parent_span_id, name, kind, status, input, output, model, prompt_tokens, completion_tokens, cost_usd, started_at, ended_at, latency_ms)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
`);

const seedAll = db.transaction(() => {
  // Generate ~50 traces spread over last 14 days
  for (let i = 0; i < 52; i++) {
    const agent = randomChoice(agents);
    const daysBack = randomBetween(0, 13);
    const startDate = daysAgo(daysBack);
    startDate.setHours(randomBetween(0, 23), randomBetween(0, 59), randomBetween(0, 59), 0);

    const traceName = randomChoice(traceNames[agent.name]);
    const status = randomChoice(statuses);
    const latencyMs = randomBetween(500, 8000);
    const endDate = new Date(startDate.getTime() + latencyMs);
    const traceId = ulid();

    // Pre-compute span data to get totals before inserting trace
    const spanCount = randomBetween(2, 5);
    const spansData: Array<{
      id: string; parentId: string | null; name: string; kind: string; status: string;
      model: string | null; promptTokens: number; completionTokens: number; cost: number;
      spanLatency: number; spanStart: Date; spanEnd: Date;
    }> = [];

    let totalPrompt = 0;
    let totalCompletion = 0;
    let totalCost = 0;
    const spanIds: string[] = [];

    for (let j = 0; j < spanCount; j++) {
      const spanId = ulid();
      spanIds.push(spanId);
      const isLlm = j === 0 || Math.random() > 0.4;
      const kind = isLlm ? "llm" : randomChoice(["tool", "chain", "retriever"] as const);
      const model = isLlm ? randomChoice(models) : null;
      const promptTokens = isLlm ? randomBetween(200, 2000) : 0;
      const completionTokens = isLlm ? randomBetween(50, 500) : 0;
      const spanCost = isLlm ? computeCost(model!, promptTokens, completionTokens) : 0;
      const spanLatency = randomBetween(100, Math.floor(latencyMs / spanCount));
      const spanStart = new Date(startDate.getTime() + j * spanLatency);
      const spanEnd = new Date(spanStart.getTime() + spanLatency);
      const spanStatus = status === "error" && j === spanCount - 1 ? "error" : "completed";

      if (isLlm) {
        totalPrompt += promptTokens;
        totalCompletion += completionTokens;
        totalCost += spanCost;
      }

      spansData.push({
        id: spanId,
        parentId: j === 0 ? null : spanIds[j - 1],
        name: kind === "llm" ? "llm.chat" : `${kind}.${traceName.split("_")[0]}`,
        kind,
        status: spanStatus,
        model,
        promptTokens,
        completionTokens,
        cost: spanCost,
        spanLatency,
        spanStart,
        spanEnd,
      });
    }

    // Insert trace first (spans reference trace_id via foreign key)
    insertTrace.run(
      traceId,
      projectId,
      agent.id,
      traceName,
      status,
      JSON.stringify({ query: `Demo input for ${traceName}` }),
      status === "error" ? null : JSON.stringify({ result: `Demo output for ${traceName}` }),
      status === "error" ? "LLM call failed due to context length exceeded" : null,
      totalPrompt + totalCompletion,
      totalPrompt,
      totalCompletion,
      totalCost,
      latencyMs,
      isoDate(startDate),
      isoDate(endDate),
      JSON.stringify({ demo: true, seed_index: i })
    );

    // Insert spans (after trace to satisfy foreign key)
    for (const span of spansData) {
      insertSpan.run(
        span.id,
        traceId,
        span.parentId,
        span.name,
        span.kind,
        span.status,
        JSON.stringify({ query: `input for ${span.name}` }),
        span.status === "error" ? null : JSON.stringify({ result: `output for ${span.name}` }),
        span.model,
        span.promptTokens,
        span.completionTokens,
        span.cost,
        isoDate(span.spanStart),
        isoDate(span.spanEnd),
        span.spanLatency
      );
    }

    // Accumulate daily stats
    const dateKey = startDate.toISOString().slice(0, 10);
    const statsKey = `${projectId}:${dateKey}`;
    const existing = dailyStatsMap.get(statsKey) ?? { total: 0, successful: 0, error: 0, tokens: 0, cost: 0, latencies: [] };
    existing.total += 1;
    if (status === "completed") existing.successful += 1;
    else existing.error += 1;
    existing.tokens += totalPrompt + totalCompletion;
    existing.cost += totalCost;
    existing.latencies.push(latencyMs);
    dailyStatsMap.set(statsKey, existing);
  }

  // Insert daily stats
  const insertStats = db.prepare(`
    INSERT INTO daily_stats (id, project_id, date, total_traces, successful_traces, error_traces, total_tokens, total_cost_usd, avg_latency_ms, p50_latency_ms, p95_latency_ms, p99_latency_ms)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  for (const [statsKey, stats] of dailyStatsMap.entries()) {
    const [, date] = statsKey.split(":");
    const sorted = [...stats.latencies].sort((a, b) => a - b);
    const avg = sorted.reduce((s, v) => s + v, 0) / sorted.length;
    const p50 = sorted[Math.floor(sorted.length * 0.5)] ?? 0;
    const p95 = sorted[Math.floor(sorted.length * 0.95)] ?? 0;
    const p99 = sorted[Math.floor(sorted.length * 0.99)] ?? 0;

    insertStats.run(ulid(), projectId, date, stats.total, stats.successful, stats.error, stats.tokens, stats.cost, avg, p50, p95, p99);
  }
});

seedAll();

const traceCount = (db.prepare("SELECT COUNT(*) as c FROM traces").get() as { c: number }).c;
const spanCount = (db.prepare("SELECT COUNT(*) as c FROM spans").get() as { c: number }).c;
const statsCount = (db.prepare("SELECT COUNT(*) as c FROM daily_stats").get() as { c: number }).c;

console.log(`\nSeed complete:`);
console.log(`  Traces:      ${traceCount}`);
console.log(`  Spans:       ${spanCount}`);
console.log(`  Daily stats: ${statsCount} days`);
console.log(`  API key:     ${apiKey}`);
