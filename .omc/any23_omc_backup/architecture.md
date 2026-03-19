# AgentFlow - System Architecture

> AI Agent Observability & Analytics SaaS Platform

## 1. Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | Next.js 14+ (App Router), TypeScript 5, Tailwind CSS 3, shadcn/ui, Recharts |
| Backend | Next.js Route Handlers (API Routes) |
| Database | SQLite via better-sqlite3 |
| Real-time | Server-Sent Events (SSE) |
| SDK | Python 3.9+ package (`agentflow-sdk`) |
| Package Manager | pnpm |
| Validation | zod (API), pydantic (SDK) |

---

## 2. Project Structure

```
any23/
├── package.json
├── pnpm-lock.yaml
├── next.config.ts
├── tsconfig.json
├── tailwind.config.ts
├── postcss.config.mjs
├── .env.local                     # AGENTFLOW_API_SECRET, DATABASE_PATH
├── components.json                # shadcn/ui config
│
├── src/
│   ├── app/
│   │   ├── layout.tsx             # Root layout with sidebar
│   │   ├── page.tsx               # Redirect to /dashboard
│   │   ├── globals.css
│   │   │
│   │   ├── dashboard/
│   │   │   └── page.tsx           # Real-time metrics dashboard
│   │   │
│   │   ├── traces/
│   │   │   ├── page.tsx           # Trace list with filters
│   │   │   └── [traceId]/
│   │   │       └── page.tsx       # Trace detail / waterfall view
│   │   │
│   │   ├── agents/
│   │   │   └── page.tsx           # Agent registry list
│   │   │
│   │   ├── analytics/
│   │   │   └── page.tsx           # Cost analytics & charts
│   │   │
│   │   └── api/
│   │       ├── v1/
│   │       │   ├── ingest/
│   │       │   │   └── route.ts       # POST - Trace ingestion
│   │       │   ├── traces/
│   │       │   │   ├── route.ts       # GET - List traces
│   │       │   │   └── [traceId]/
│   │       │   │       └── route.ts   # GET - Single trace with spans
│   │       │   ├── agents/
│   │       │   │   ├── route.ts       # GET/POST - Agent registry
│   │       │   │   └── [agentId]/
│   │       │   │       └── route.ts   # GET/PATCH/DELETE - Single agent
│   │       │   ├── analytics/
│   │       │   │   ├── summary/
│   │       │   │   │   └── route.ts   # GET - Aggregate metrics
│   │       │   │   └── cost/
│   │       │   │       └── route.ts   # GET - Cost breakdown
│   │       │   └── stream/
│   │       │       └── route.ts       # GET (SSE) - Real-time events
│   │       └── health/
│   │           └── route.ts           # GET - Health check
│   │
│   ├── components/
│   │   ├── ui/                    # shadcn/ui primitives (button, card, table, etc.)
│   │   ├── layout/
│   │   │   ├── sidebar.tsx
│   │   │   ├── header.tsx
│   │   │   └── nav-item.tsx
│   │   ├── dashboard/
│   │   │   ├── metrics-cards.tsx       # KPI cards (latency, cost, success rate)
│   │   │   ├── latency-chart.tsx       # Recharts line chart
│   │   │   ├── token-usage-chart.tsx   # Recharts bar chart
│   │   │   ├── cost-chart.tsx          # Recharts area chart
│   │   │   └── recent-traces.tsx       # Latest traces table
│   │   ├── traces/
│   │   │   ├── trace-list.tsx
│   │   │   ├── trace-filters.tsx
│   │   │   ├── trace-waterfall.tsx     # Waterfall/timeline visualization
│   │   │   ├── span-detail.tsx         # Span detail panel
│   │   │   └── span-row.tsx
│   │   ├── agents/
│   │   │   ├── agent-list.tsx
│   │   │   └── agent-card.tsx
│   │   └── analytics/
│   │       ├── cost-breakdown.tsx
│   │       ├── model-usage-chart.tsx
│   │       └── date-range-picker.tsx
│   │
│   ├── lib/
│   │   ├── db.ts                  # Database singleton (better-sqlite3)
│   │   ├── db-schema.ts           # Schema creation & migrations
│   │   ├── api-key.ts             # API key validation middleware
│   │   ├── utils.ts               # cn() and helpers
│   │   └── constants.ts           # Shared constants
│   │
│   ├── hooks/
│   │   ├── use-sse.ts             # SSE subscription hook
│   │   ├── use-traces.ts          # Trace fetching with SWR
│   │   ├── use-agents.ts          # Agent fetching with SWR
│   │   └── use-analytics.ts       # Analytics fetching with SWR
│   │
│   └── types/
│       ├── trace.ts               # Trace & Span types
│       ├── agent.ts               # Agent types
│       ├── analytics.ts           # Analytics types
│       └── api.ts                 # API request/response types
│
├── sdk/
│   └── python/
│       ├── pyproject.toml
│       ├── README.md
│       ├── agentflow_sdk/
│       │   ├── __init__.py
│       │   ├── client.py          # AgentFlowClient
│       │   ├── tracer.py          # Tracer context manager & decorator
│       │   ├── models.py          # Pydantic models
│       │   ├── exporters.py       # HTTP exporter (batch + flush)
│       │   └── integrations/
│       │       ├── __init__.py
│       │       ├── langchain.py   # LangChain/LangGraph callback handler
│       │       ├── crewai.py      # CrewAI auto-instrumentation
│       │       └── openai.py      # OpenAI Agents SDK hook
│       └── tests/
│           ├── test_client.py
│           ├── test_tracer.py
│           └── test_exporters.py
│
└── .omc/
    └── architecture.md            # This file
```

---

## 3. Database Schema

All tables use SQLite. Timestamps are stored as ISO 8601 text strings. IDs are ULIDs (text, sortable).

### 3.1 `projects`

| Column | Type | Constraints | Description |
|--------|------|------------|-------------|
| id | TEXT | PRIMARY KEY | ULID |
| name | TEXT | NOT NULL | Project name |
| api_key | TEXT | NOT NULL UNIQUE | API key for SDK auth (`af_proj_...`) |
| created_at | TEXT | NOT NULL DEFAULT (datetime('now')) | |
| updated_at | TEXT | NOT NULL DEFAULT (datetime('now')) | |

### 3.2 `agents`

| Column | Type | Constraints | Description |
|--------|------|------------|-------------|
| id | TEXT | PRIMARY KEY | ULID |
| project_id | TEXT | NOT NULL REFERENCES projects(id) | |
| name | TEXT | NOT NULL | Agent name (e.g. "ResearchAgent") |
| framework | TEXT | | "langgraph" / "crewai" / "openai" / "custom" |
| description | TEXT | | Human-readable description |
| metadata | TEXT | | JSON blob for arbitrary tags |
| first_seen_at | TEXT | NOT NULL DEFAULT (datetime('now')) | |
| last_seen_at | TEXT | NOT NULL DEFAULT (datetime('now')) | |

**Index**: `idx_agents_project_id ON agents(project_id)`

### 3.3 `traces`

| Column | Type | Constraints | Description |
|--------|------|------------|-------------|
| id | TEXT | PRIMARY KEY | ULID |
| project_id | TEXT | NOT NULL REFERENCES projects(id) | |
| agent_id | TEXT | REFERENCES agents(id) | |
| name | TEXT | NOT NULL | Trace name (e.g. "user_query_research") |
| status | TEXT | NOT NULL DEFAULT 'running' | "running" / "completed" / "error" |
| input | TEXT | | JSON - initial input to agent |
| output | TEXT | | JSON - final output from agent |
| error_message | TEXT | | Error message if status=error |
| total_tokens | INTEGER | NOT NULL DEFAULT 0 | Sum of all LLM span tokens |
| prompt_tokens | INTEGER | NOT NULL DEFAULT 0 | |
| completion_tokens | INTEGER | NOT NULL DEFAULT 0 | |
| total_cost_usd | REAL | NOT NULL DEFAULT 0.0 | Computed cost in USD |
| latency_ms | INTEGER | | End-to-end latency in ms |
| started_at | TEXT | NOT NULL | ISO 8601 |
| ended_at | TEXT | | ISO 8601, NULL if still running |
| metadata | TEXT | | JSON blob for tags/labels |

**Indexes**:
- `idx_traces_project_id ON traces(project_id)`
- `idx_traces_agent_id ON traces(agent_id)`
- `idx_traces_started_at ON traces(started_at)`
- `idx_traces_status ON traces(status)`

### 3.4 `spans`

Represents individual steps within a trace (LLM calls, tool calls, agent steps).

| Column | Type | Constraints | Description |
|--------|------|------------|-------------|
| id | TEXT | PRIMARY KEY | ULID |
| trace_id | TEXT | NOT NULL REFERENCES traces(id) ON DELETE CASCADE | |
| parent_span_id | TEXT | REFERENCES spans(id) | NULL for root span |
| name | TEXT | NOT NULL | Span name (e.g. "llm.chat", "tool.search") |
| kind | TEXT | NOT NULL | "llm" / "tool" / "agent" / "chain" / "retriever" / "custom" |
| status | TEXT | NOT NULL DEFAULT 'running' | "running" / "completed" / "error" |
| input | TEXT | | JSON - input to this step |
| output | TEXT | | JSON - output from this step |
| error_message | TEXT | | |
| model | TEXT | | LLM model name (for kind=llm) |
| prompt_tokens | INTEGER | DEFAULT 0 | For kind=llm |
| completion_tokens | INTEGER | DEFAULT 0 | For kind=llm |
| cost_usd | REAL | DEFAULT 0.0 | Computed cost for this span |
| started_at | TEXT | NOT NULL | ISO 8601 |
| ended_at | TEXT | | ISO 8601 |
| latency_ms | INTEGER | | |
| metadata | TEXT | | JSON blob |

**Indexes**:
- `idx_spans_trace_id ON spans(trace_id)`
- `idx_spans_parent_span_id ON spans(parent_span_id)`
- `idx_spans_kind ON spans(kind)`

### 3.5 `daily_stats`

Pre-aggregated daily statistics for fast dashboard queries.

| Column | Type | Constraints | Description |
|--------|------|------------|-------------|
| id | TEXT | PRIMARY KEY | ULID |
| project_id | TEXT | NOT NULL REFERENCES projects(id) | |
| date | TEXT | NOT NULL | "YYYY-MM-DD" |
| total_traces | INTEGER | NOT NULL DEFAULT 0 | |
| successful_traces | INTEGER | NOT NULL DEFAULT 0 | |
| error_traces | INTEGER | NOT NULL DEFAULT 0 | |
| total_tokens | INTEGER | NOT NULL DEFAULT 0 | |
| total_cost_usd | REAL | NOT NULL DEFAULT 0.0 | |
| avg_latency_ms | REAL | DEFAULT 0.0 | |
| p50_latency_ms | REAL | DEFAULT 0.0 | |
| p95_latency_ms | REAL | DEFAULT 0.0 | |
| p99_latency_ms | REAL | DEFAULT 0.0 | |

**Unique**: `uq_daily_stats_project_date ON daily_stats(project_id, date)`

---

## 4. API Endpoints

All API routes are under `/api/v1/`. SDK-facing endpoints require `X-API-Key` header. Dashboard endpoints are unauthenticated (MVP - single-tenant).

### 4.1 Health Check

```
GET /api/health
Response: { "status": "ok", "timestamp": "2026-03-19T..." }
```

### 4.2 Trace Ingestion (SDK → Server)

```
POST /api/v1/ingest
Headers: X-API-Key: af_proj_...
Content-Type: application/json

Request Body:
{
  "agent_name": "ResearchAgent",
  "agent_framework": "langgraph",
  "trace": {
    "id": "01HX...",                  // Client-generated ULID
    "name": "research_query",
    "status": "completed",            // "completed" | "error"
    "input": { ... },                 // Arbitrary JSON
    "output": { ... },
    "error_message": null,
    "started_at": "2026-03-19T10:00:00Z",
    "ended_at": "2026-03-19T10:00:03Z",
    "metadata": { "user_id": "u123" }
  },
  "spans": [
    {
      "id": "01HX...",
      "parent_span_id": null,
      "name": "llm.chat",
      "kind": "llm",                  // "llm" | "tool" | "agent" | "chain" | "retriever" | "custom"
      "status": "completed",
      "input": { "messages": [...] },
      "output": { "content": "..." },
      "model": "gpt-4o",
      "prompt_tokens": 1200,
      "completion_tokens": 350,
      "started_at": "2026-03-19T10:00:00.500Z",
      "ended_at": "2026-03-19T10:00:01.800Z",
      "metadata": {}
    }
  ]
}

Response 200:
{
  "success": true,
  "trace_id": "01HX..."
}

Response 401: { "error": "Invalid API key" }
Response 400: { "error": "Validation error", "details": [...] }
```

**Server-side logic**:
1. Validate API key → resolve `project_id`
2. Upsert agent by `(project_id, agent_name)` → get `agent_id`
3. Compute cost per span using model pricing lookup
4. Compute trace totals (tokens, cost, latency)
5. Insert trace + spans in a single transaction
6. Update `daily_stats` via upsert
7. Emit SSE event for real-time dashboard

### 4.3 List Traces

```
GET /api/v1/traces?page=1&limit=50&status=completed&agent_id=...&from=...&to=...&search=...

Response 200:
{
  "data": [
    {
      "id": "01HX...",
      "name": "research_query",
      "agent_name": "ResearchAgent",
      "status": "completed",
      "total_tokens": 1550,
      "total_cost_usd": 0.0234,
      "latency_ms": 3000,
      "started_at": "2026-03-19T10:00:00Z",
      "span_count": 5
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 50,
    "total": 1234,
    "total_pages": 25
  }
}
```

**Query params**:
| Param | Type | Description |
|-------|------|------------|
| page | int | Default 1 |
| limit | int | Default 50, max 100 |
| status | string | Filter by status |
| agent_id | string | Filter by agent |
| from | string | ISO 8601 start date |
| to | string | ISO 8601 end date |
| search | string | Search trace name |

### 4.4 Get Trace Detail

```
GET /api/v1/traces/:traceId

Response 200:
{
  "id": "01HX...",
  "name": "research_query",
  "agent": { "id": "...", "name": "ResearchAgent", "framework": "langgraph" },
  "status": "completed",
  "input": { ... },
  "output": { ... },
  "total_tokens": 1550,
  "prompt_tokens": 1200,
  "completion_tokens": 350,
  "total_cost_usd": 0.0234,
  "latency_ms": 3000,
  "started_at": "...",
  "ended_at": "...",
  "metadata": { ... },
  "spans": [
    {
      "id": "01HX...",
      "parent_span_id": null,
      "name": "llm.chat",
      "kind": "llm",
      "status": "completed",
      "input": { ... },
      "output": { ... },
      "model": "gpt-4o",
      "prompt_tokens": 1200,
      "completion_tokens": 350,
      "cost_usd": 0.0234,
      "started_at": "...",
      "ended_at": "...",
      "latency_ms": 1300,
      "metadata": {}
    }
  ]
}

Response 404: { "error": "Trace not found" }
```

### 4.5 Agent Registry

```
GET /api/v1/agents?page=1&limit=20

Response 200:
{
  "data": [
    {
      "id": "01HX...",
      "name": "ResearchAgent",
      "framework": "langgraph",
      "description": "...",
      "trace_count": 456,
      "avg_latency_ms": 2300,
      "avg_cost_usd": 0.018,
      "success_rate": 0.97,
      "last_seen_at": "2026-03-19T..."
    }
  ],
  "pagination": { ... }
}
```

```
POST /api/v1/agents
Headers: X-API-Key: ...
Body: { "name": "MyAgent", "framework": "crewai", "description": "..." }
Response 201: { "id": "01HX...", "name": "MyAgent", ... }
```

```
GET    /api/v1/agents/:agentId         → Agent detail with stats
PATCH  /api/v1/agents/:agentId         → Update description/metadata
DELETE /api/v1/agents/:agentId         → Soft delete
```

### 4.6 Analytics

```
GET /api/v1/analytics/summary?from=2026-03-01&to=2026-03-19&project_id=...

Response 200:
{
  "period": { "from": "2026-03-01", "to": "2026-03-19" },
  "total_traces": 12450,
  "successful_traces": 12100,
  "error_traces": 350,
  "success_rate": 0.9719,
  "total_tokens": 45000000,
  "total_cost_usd": 523.45,
  "avg_latency_ms": 2150,
  "p50_latency_ms": 1800,
  "p95_latency_ms": 5200,
  "p99_latency_ms": 8900,
  "daily": [
    {
      "date": "2026-03-01",
      "traces": 650,
      "tokens": 2400000,
      "cost_usd": 27.50,
      "avg_latency_ms": 2100,
      "success_rate": 0.98
    }
  ]
}
```

```
GET /api/v1/analytics/cost?from=...&to=...&group_by=agent|model|day

Response 200 (group_by=model):
{
  "period": { "from": "...", "to": "..." },
  "total_cost_usd": 523.45,
  "breakdown": [
    { "group": "gpt-4o", "cost_usd": 320.00, "tokens": 30000000, "percentage": 61.1 },
    { "group": "gpt-4o-mini", "cost_usd": 120.00, "tokens": 12000000, "percentage": 22.9 },
    { "group": "claude-sonnet-4-6", "cost_usd": 83.45, "tokens": 3000000, "percentage": 15.9 }
  ]
}
```

### 4.7 Real-time Stream (SSE)

```
GET /api/v1/stream
Accept: text/event-stream

Events:
  event: trace:created
  data: { "trace_id": "01HX...", "name": "...", "agent_name": "...", "started_at": "..." }

  event: trace:completed
  data: { "trace_id": "01HX...", "status": "completed", "latency_ms": 3000, "total_cost_usd": 0.023 }

  event: metrics:updated
  data: { "total_traces_today": 450, "cost_today_usd": 12.34, "avg_latency_ms": 2100, "success_rate": 0.97 }
```

SSE implementation: use a simple in-memory event bus (EventEmitter). Each SSE connection subscribes. The ingest endpoint publishes events after successful write.

---

## 5. Frontend Pages

### 5.1 Layout (`/src/app/layout.tsx`)
- Left sidebar navigation: Dashboard, Traces, Agents, Analytics
- Header with project name
- SWR provider for data fetching

### 5.2 Dashboard (`/dashboard`)
**Components**: `metrics-cards`, `latency-chart`, `token-usage-chart`, `cost-chart`, `recent-traces`

| Section | Description |
|---------|------------|
| KPI Cards (top row) | 4 cards: Total Traces (24h), Avg Latency, Total Cost (24h), Success Rate |
| Latency Chart | Line chart showing p50/p95/p99 over last 7 days |
| Token Usage | Stacked bar chart by model over last 7 days |
| Cost Trend | Area chart showing daily cost over last 30 days |
| Recent Traces | Table of last 10 traces with status badges |

Real-time: SSE `metrics:updated` events update KPI cards without polling.

### 5.3 Traces List (`/traces`)
**Components**: `trace-list`, `trace-filters`

- Filterable/searchable table of all traces
- Columns: Name, Agent, Status (badge), Tokens, Cost, Latency, Time
- Filters: status dropdown, agent dropdown, date range picker, search input
- Pagination
- Click row → navigate to `/traces/[traceId]`

### 5.4 Trace Detail (`/traces/[traceId]`)
**Components**: `trace-waterfall`, `span-row`, `span-detail`

- Header: trace name, status badge, total latency, total cost, token count
- **Waterfall View**: Horizontal timeline bars showing each span's start/duration relative to trace start
  - Nested spans are indented under parent spans
  - Color-coded by kind: blue=llm, green=tool, purple=agent, gray=chain
  - Click a span to open detail panel
- **Span Detail Panel** (right side or bottom):
  - Span name, kind, model, status
  - Timing: started_at, ended_at, latency
  - Token usage (for LLM spans)
  - Input/Output as collapsible JSON viewers
  - Error message if present

### 5.5 Agents (`/agents`)
**Components**: `agent-list`, `agent-card`

- Grid of agent cards
- Each card: name, framework badge, trace count, avg latency, success rate, last seen
- Click → could expand inline or navigate to filtered traces view

### 5.6 Analytics (`/analytics`)
**Components**: `cost-breakdown`, `model-usage-chart`, `date-range-picker`

- Date range picker (preset: 7d, 30d, 90d, custom)
- Cost over time area chart
- Cost breakdown pie/bar chart (by agent, by model)
- Token usage by model bar chart
- Top 5 most expensive agents table

---

## 6. Python SDK Design

### 6.1 Installation

```bash
pip install agentflow-sdk
```

### 6.2 Public API

```python
from agentflow import AgentFlow, trace, span

# Initialize client
af = AgentFlow(
    api_key="af_proj_...",
    endpoint="https://your-agentflow.com",  # default: http://localhost:3000
    batch_size=10,          # Flush after N traces (default: 10)
    flush_interval=5.0,     # Flush every N seconds (default: 5.0)
)

# === Decorator-based tracing ===

@af.trace(name="research_query")
def run_research(query: str):
    result = do_llm_call(query)
    return result

# === Context manager tracing ===

with af.trace(name="research_query") as t:
    t.set_input({"query": "What is AI?"})

    with t.span(name="llm.chat", kind="llm") as s:
        s.set_input({"messages": [...]})
        response = openai_client.chat(...)
        s.set_output({"content": response.content})
        s.set_model("gpt-4o")
        s.set_tokens(prompt=1200, completion=350)

    with t.span(name="tool.search", kind="tool") as s:
        s.set_input({"query": "AI research"})
        results = search(...)
        s.set_output({"results": results})

    t.set_output({"answer": "..."})

# === Framework integrations ===

# LangChain / LangGraph
from agentflow.integrations.langchain import AgentFlowCallbackHandler
handler = AgentFlowCallbackHandler(client=af)
chain.invoke(input, config={"callbacks": [handler]})

# CrewAI
from agentflow.integrations.crewai import instrument_crewai
instrument_crewai(af)  # Monkey-patches CrewAI to auto-trace

# OpenAI Agents SDK
from agentflow.integrations.openai import AgentFlowOpenAITracer
tracer = AgentFlowOpenAITracer(client=af)
# Pass as tracing handler to OpenAI Agents SDK

# === Shutdown (flush remaining) ===
af.shutdown()
```

### 6.3 SDK Internal Architecture

```
AgentFlow (client.py)
  ├── Tracer (tracer.py)         # Manages active trace + span tree via contextvars
  │   ├── TraceContext           # Holds trace_id, spans list, timing
  │   └── SpanContext            # Holds span_id, parent_span_id, timing, attributes
  ├── BatchExporter (exporters.py)
  │   ├── Queue (thread-safe)    # Pending traces waiting to be sent
  │   ├── Flush thread           # Periodic timer to flush queue
  │   └── HTTP POST /api/v1/ingest
  └── Models (models.py)         # Pydantic: TracePayload, SpanPayload, IngestRequest
```

**Key design decisions**:
- `contextvars` for automatic parent-child span linking in async code
- Background thread for batch flushing (non-blocking)
- Automatic retry with exponential backoff (max 3 retries)
- Graceful shutdown: `af.shutdown()` flushes remaining queue
- Thread-safe queue for multi-threaded applications

### 6.4 SDK Models (Pydantic)

```python
class SpanPayload(BaseModel):
    id: str
    parent_span_id: str | None = None
    name: str
    kind: Literal["llm", "tool", "agent", "chain", "retriever", "custom"]
    status: Literal["completed", "error"] = "completed"
    input: dict | None = None
    output: dict | None = None
    error_message: str | None = None
    model: str | None = None
    prompt_tokens: int = 0
    completion_tokens: int = 0
    started_at: str
    ended_at: str | None = None
    metadata: dict = {}

class IngestRequest(BaseModel):
    agent_name: str
    agent_framework: str | None = None
    trace: TracePayload
    spans: list[SpanPayload]
```

---

## 7. Data Flow

```
┌──────────────────────────────────────────────────────────────────────┐
│  User's AI Agent Application                                        │
│                                                                      │
│  @af.trace() / with af.trace() / Callback Handler                   │
│       │                                                              │
│       ▼                                                              │
│  ┌──────────────┐                                                    │
│  │ AgentFlow SDK │  (Python)                                         │
│  │  - Tracer     │  Collects spans via contextvars                   │
│  │  - Exporter   │  Batches in background thread                     │
│  └──────┬───────┘                                                    │
│         │ HTTP POST /api/v1/ingest (JSON, batched)                   │
└─────────┼────────────────────────────────────────────────────────────┘
          │
          ▼
┌──────────────────────────────────────────────────────────────────────┐
│  AgentFlow Server (Next.js)                                          │
│                                                                      │
│  ┌─────────────────────┐                                             │
│  │ POST /api/v1/ingest │                                             │
│  │  1. Validate API key│                                             │
│  │  2. Parse & validate│  (zod)                                      │
│  │  3. Compute costs   │  (model pricing table)                      │
│  │  4. DB transaction: │                                             │
│  │     - Upsert agent  │                                             │
│  │     - Insert trace  │                                             │
│  │     - Insert spans  │                                             │
│  │     - Upsert daily  │                                             │
│  │       stats         │                                             │
│  │  5. Emit SSE event  │                                             │
│  └─────────┬───────────┘                                             │
│            │                                                         │
│       ┌────┴─────┐                                                   │
│       ▼          ▼                                                   │
│  ┌─────────┐  ┌──────────┐                                          │
│  │ SQLite  │  │ SSE Bus  │ (in-memory EventEmitter)                  │
│  │ (disk)  │  │          │                                           │
│  └────┬────┘  └────┬─────┘                                          │
│       │             │                                                │
│       ▼             ▼                                                │
│  ┌──────────────────────────────────┐                                │
│  │ GET /api/v1/traces              │  Dashboard fetches via SWR      │
│  │ GET /api/v1/analytics/summary   │                                 │
│  │ GET /api/v1/analytics/cost      │                                 │
│  │ GET /api/v1/stream (SSE)        │  Real-time push                 │
│  └──────────────┬───────────────────┘                                │
│                 │                                                    │
└─────────────────┼────────────────────────────────────────────────────┘
                  │
                  ▼
┌──────────────────────────────────────────────────────────────────────┐
│  Browser (Next.js Frontend)                                          │
│                                                                      │
│  ┌────────────┐  ┌────────────┐  ┌──────────┐  ┌───────────┐       │
│  │ Dashboard   │  │ Traces     │  │ Agents   │  │ Analytics │       │
│  │ - KPI cards │  │ - List     │  │ - Grid   │  │ - Cost    │       │
│  │ - Charts    │  │ - Waterfall│  │ - Stats  │  │ - Models  │       │
│  │ (SSE live)  │  │ - Detail   │  │          │  │ - Trends  │       │
│  └────────────┘  └────────────┘  └──────────┘  └───────────┘       │
└──────────────────────────────────────────────────────────────────────┘
```

---

## 8. Model Pricing Table

Hardcoded in `src/lib/constants.ts` for cost computation:

```typescript
export const MODEL_PRICING: Record<string, { promptPer1k: number; completionPer1k: number }> = {
  "gpt-4o":            { promptPer1k: 0.0025,  completionPer1k: 0.01 },
  "gpt-4o-mini":       { promptPer1k: 0.00015, completionPer1k: 0.0006 },
  "gpt-4-turbo":       { promptPer1k: 0.01,    completionPer1k: 0.03 },
  "gpt-3.5-turbo":     { promptPer1k: 0.0005,  completionPer1k: 0.0015 },
  "claude-opus-4-6":   { promptPer1k: 0.015,   completionPer1k: 0.075 },
  "claude-sonnet-4-6": { promptPer1k: 0.003,   completionPer1k: 0.015 },
  "claude-haiku-4-5":  { promptPer1k: 0.001,   completionPer1k: 0.005 },
};
```

---

## 9. Key Design Decisions

1. **SQLite for MVP**: Single-file database, zero ops, sufficient for single-tenant MVP. Migrate to PostgreSQL when multi-tenant is needed.

2. **ULID over UUID**: Sortable by creation time, which benefits trace listing queries. Generated client-side in SDK, server-side for agents/projects.

3. **Batch ingestion**: SDK batches traces and sends periodically to reduce HTTP overhead. Server processes each batch in a single SQLite transaction.

4. **SSE over WebSocket**: Simpler implementation for one-directional server-to-client push. Built into Next.js Route Handlers via `ReadableStream`.

5. **Pre-aggregated daily_stats**: Avoids expensive `GROUP BY` on large traces table for dashboard queries. Updated incrementally on each ingest.

6. **SWR for data fetching**: Provides caching, revalidation, and optimistic UI. SSE supplements SWR for real-time KPI updates.

7. **Single project scope for MVP**: One default project auto-created on first run. API key stored in `.env.local`. Multi-project support is a future enhancement.

---

## 10. Environment Variables

```env
# .env.local
DATABASE_PATH=./data/agentflow.db
AGENTFLOW_API_SECRET=af_proj_xxxxxxxxxxxxxxxxxxxx
NODE_ENV=development
```

---

## 11. Dependencies

### Next.js App (package.json)

```json
{
  "dependencies": {
    "next": "^14.2",
    "react": "^18.3",
    "react-dom": "^18.3",
    "better-sqlite3": "^11.0",
    "ulid": "^2.3",
    "zod": "^3.23",
    "swr": "^2.2",
    "recharts": "^2.12",
    "date-fns": "^3.6",
    "clsx": "^2.1",
    "tailwind-merge": "^2.3"
  },
  "devDependencies": {
    "@types/better-sqlite3": "^7.6",
    "@types/node": "^20",
    "@types/react": "^18",
    "typescript": "^5.4",
    "tailwindcss": "^3.4",
    "postcss": "^8.4",
    "autoprefixer": "^10.4",
    "@shadcn/ui": "latest"
  }
}
```

### Python SDK (pyproject.toml)

```toml
[project]
name = "agentflow-sdk"
version = "0.1.0"
requires-python = ">=3.9"
dependencies = [
    "httpx>=0.27",
    "pydantic>=2.0",
    "python-ulid>=2.0",
]

[project.optional-dependencies]
langchain = ["langchain-core>=0.2"]
crewai = ["crewai>=0.30"]
openai = ["openai>=1.30"]
```
