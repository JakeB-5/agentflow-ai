# AgentFlow

AI Agent Observability & Analytics Platform

AgentFlow는 AI 에이전트의 실행을 추적, 모니터링, 분석하는 오픈소스 SaaS 플랫폼입니다. LangGraph, CrewAI, OpenAI Agents SDK 등 주요 프레임워크를 지원하며, Python SDK를 통해 간편하게 에이전트를 계측할 수 있습니다.

## Features

- **Trace Collection** - AI 에이전트 실행의 전체 트레이스를 수집 (LLM 호출, 도구 사용, 에이전트 스텝)
- **Real-time Dashboard** - 실시간 KPI 대시보드 (레이턴시, 토큰 사용량, 비용, 성공률)
- **Waterfall Trace Viewer** - 에이전트 실행 흐름을 타임라인으로 시각화
- **Cost Analytics** - 모델별, 에이전트별, 일별 비용 분석
- **Agent Registry** - 등록된 에이전트 목록 관리 및 성능 통계
- **Multi-framework SDK** - Python SDK with decorators, context managers, auto-instrumentation
- **SSE Real-time Updates** - Server-Sent Events를 통한 실시간 대시보드 업데이트

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | Next.js 16 (App Router), TypeScript, Tailwind CSS 4, shadcn/ui, Recharts |
| Backend | Next.js Route Handlers |
| Database | SQLite (better-sqlite3) |
| Real-time | Server-Sent Events (SSE) |
| SDK | Python 3.9+ (httpx, pydantic v2) |

## Quick Start

### Prerequisites

- Node.js 20+
- pnpm 9+
- Python 3.9+ (SDK 사용 시)

### Installation

```bash
git clone https://github.com/anylabs/agentflow.git
cd agentflow
pnpm install

# Set up environment
cp .env.local.example .env.local

# Initialize database with seed data
pnpm seed

# Start development server
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000) to see the dashboard.

### Environment Variables

```env
DATABASE_PATH=./data/agentflow.db
AGENTFLOW_API_SECRET=af_proj_your_secret_key_here
```

## Python SDK

### Installation

```bash
pip install agentflow-sdk

# With framework integrations
pip install agentflow-sdk[langchain]
pip install agentflow-sdk[crewai]
pip install agentflow-sdk[openai]
```

### Quick Start

```python
from agentflow_sdk import AgentFlow

af = AgentFlow(
    api_key="af_proj_...",
    endpoint="http://localhost:3000",
    agent_name="MyAgent",
    agent_framework="custom",
)

# Context manager
with af.trace(name="my_task") as t:
    t.set_input({"query": "What is AI?"})

    with t.span(name="llm.chat", kind="llm") as s:
        s.set_model("gpt-4o")
        s.set_input({"messages": [{"role": "user", "content": "What is AI?"}]})
        # ... your LLM call ...
        s.set_output({"content": "AI is..."})
        s.set_tokens(prompt=100, completion=50)

    t.set_output({"answer": "AI is..."})

# Decorator
@af.trace(name="research")
def research(query: str):
    # ... your agent logic ...
    return result

af.shutdown()
```

### LangChain / LangGraph Integration

```python
from agentflow_sdk.integrations.langchain import AgentFlowCallbackHandler

handler = AgentFlowCallbackHandler(client=af)
chain.invoke(input, config={"callbacks": [handler]})
```

### CrewAI Integration

```python
from agentflow_sdk.integrations.crewai import instrument_crewai

instrument_crewai(af)
# All CrewAI crew executions are now auto-traced
```

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/health` | Health check |
| POST | `/api/v1/ingest` | Trace ingestion (SDK → Server) |
| GET | `/api/v1/traces` | List traces with filters |
| GET | `/api/v1/traces/:id` | Trace detail with spans |
| GET/POST | `/api/v1/agents` | Agent registry |
| GET/PATCH/DELETE | `/api/v1/agents/:id` | Agent CRUD |
| GET | `/api/v1/analytics/summary` | Aggregated metrics |
| GET | `/api/v1/analytics/cost` | Cost breakdown |
| GET | `/api/v1/stream` | SSE real-time stream |

## Project Structure

```
agentflow/
├── src/
│   ├── app/              # Next.js App Router pages + API routes
│   │   ├── dashboard/    # Real-time metrics dashboard
│   │   ├── traces/       # Trace list + waterfall detail view
│   │   ├── agents/       # Agent registry
│   │   ├── analytics/    # Cost analytics & charts
│   │   └── api/v1/       # REST API endpoints
│   ├── components/       # React components (layout, dashboard, traces, etc.)
│   ├── hooks/            # Custom hooks (SSE, SWR data fetching)
│   ├── lib/              # Core utilities (db, auth, SSE bus, constants)
│   └── types/            # TypeScript type definitions
├── sdk/python/           # Python SDK (agentflow-sdk)
│   ├── agentflow_sdk/    # SDK source
│   └── tests/            # SDK tests (26 tests)
├── scripts/              # Seed script
└── data/                 # SQLite database (gitignored)
```

## Development

```bash
# Dev server
pnpm dev

# Production build
pnpm build

# Lint
pnpm lint

# Seed database
pnpm seed

# Python SDK tests
cd sdk/python && python -m pytest tests/ -v
```

## License

MIT
