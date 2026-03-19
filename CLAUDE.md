# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

AgentFlow is an AI Agent Observability & Analytics SaaS platform. It collects execution traces from AI agents (LangGraph, CrewAI, OpenAI Agents SDK), visualizes them in a real-time dashboard, and provides cost analytics.

Monorepo: Next.js web app + Python SDK in `sdk/python/`.

## Build & Development Commands

```bash
pnpm install          # Install dependencies
pnpm dev              # Dev server (http://localhost:3000)
pnpm build            # Production build
pnpm lint             # ESLint
pnpm seed             # Seed database with demo data

# Python SDK tests
cd sdk/python && python -m pytest tests/ -v
```

## Architecture

### Data Flow
SDK (Python) → HTTP POST /api/v1/ingest → SQLite + SSE event bus → SWR + SSE → Dashboard

### Backend (Next.js Route Handlers)
- `src/lib/db.ts` - SQLite singleton (better-sqlite3, WAL mode). Lazy-initialized, auto-creates `data/` directory.
- `src/lib/db-schema.ts` - 5 tables: `projects`, `agents`, `traces`, `spans`, `daily_stats`. Auto-creates schema + default project on first call.
- `src/lib/api-key.ts` - Validates `X-API-Key` header against `projects` table.
- `src/lib/sse.ts` - In-memory EventEmitter for real-time push to dashboard via SSE.
- `src/lib/constants.ts` - `MODEL_PRICING` table for cost computation. `computeSpanCost()` helper.

### Frontend (Next.js App Router)
- All pages are client components using SWR for data fetching.
- Dark theme (slate-950/900/800) with shadcn/ui components.
- Key visualization: `src/components/traces/trace-waterfall.tsx` - waterfall timeline of spans.
- SSE hook (`src/hooks/use-sse.ts`) listens to named events: `trace:created`, `trace:completed`, `metrics:updated`.

### Python SDK (`sdk/python/agentflow_sdk/`)
- `client.py` - Main `AgentFlow` client. `trace()` returns `TraceContext` (decorator + context manager).
- `tracer.py` - `TraceContext` + `SpanContext` using `contextvars` for automatic parent-child span linking.
- `exporters.py` - `BatchExporter` with background daemon thread. Sends one HTTP request per trace to `/api/v1/ingest` with `X-API-Key` header.
- `integrations/` - Optional framework adapters (langchain, crewai, openai). Import-guarded.

### Key Conventions
- IDs: ULIDs (sortable by time) everywhere.
- Timestamps: ISO 8601 strings in SQLite.
- API versioning: all routes under `/api/v1/`.
- Ingest payload shape: `{ agent_name, agent_framework, trace, spans }` (single trace per request).
- Agent deletion is soft-delete (`deleted_at` column).
- `daily_stats` table is pre-aggregated, updated incrementally on each ingest.

### Environment Variables
- `DATABASE_PATH` - SQLite file path (default: `./data/agentflow.db`)
- `AGENTFLOW_API_SECRET` - API key for SDK auth (prefix: `af_proj_`)
