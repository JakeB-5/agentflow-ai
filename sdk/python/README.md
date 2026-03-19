# AgentFlow Python SDK

Python SDK for [AgentFlow](https://agentflow.ai) - AI Agent Observability Platform.

Instrument your AI agents with a single decorator or context manager and get full trace/span visibility in the AgentFlow dashboard.

## Installation

```bash
pip install agentflow-sdk
```

With framework integrations:

```bash
pip install "agentflow-sdk[langchain]"
pip install "agentflow-sdk[crewai]"
pip install "agentflow-sdk[openai]"
pip install "agentflow-sdk[all]"   # all integrations
```

## Quick Start

### Context Manager

```python
from agentflow_sdk import AgentFlow

af = AgentFlow(api_key="your-api-key", endpoint="https://your-agentflow.com")

with af.trace("research-agent") as trace:
    trace.set_input({"query": "What is the capital of France?"})

    with trace.span("retrieve-context", kind="retrieval") as span:
        span.set_input("France capital")
        docs = retrieve_docs("France capital")
        span.set_output(docs)

    with trace.span("generate-answer", kind="llm") as span:
        span.set_model("gpt-4o")
        answer = call_llm(docs)
        span.set_tokens(input_tokens=150, output_tokens=40)
        span.set_output(answer)

    trace.set_output(answer)

af.shutdown()
```

### Client as Context Manager

```python
from agentflow_sdk import AgentFlow

with AgentFlow(api_key="your-api-key") as af:
    with af.trace("my-agent") as trace:
        trace.set_input("user question")
        result = run_agent("user question")
        trace.set_output(result)
# af.shutdown() is called automatically
```

## Configuration

| Parameter | Default | Description |
|---|---|---|
| `api_key` | required | Your AgentFlow API key |
| `endpoint` | `https://api.agentflow.ai` | AgentFlow server URL |
| `batch_size` | `10` | Number of traces to batch before sending |
| `flush_interval` | `5.0` | Seconds between automatic flushes |
| `agent_name` | `None` | Name of your agent (attached to all traces) |
| `agent_framework` | `None` | Framework name (e.g. `"langchain"`, `"crewai"`) |

## Span Kinds

| Kind | Use case |
|---|---|
| `"llm"` | LLM inference calls |
| `"tool"` | Tool / function calls |
| `"agent"` | Sub-agent invocations |
| `"chain"` | Pipelines or chains |
| `"retrieval"` | Vector search / RAG retrieval |
| `"custom"` | Everything else |

## Framework Integrations

### LangChain

```python
from agentflow_sdk import AgentFlow
from agentflow_sdk.integrations.langchain import AgentFlowCallbackHandler

af = AgentFlow(api_key="your-api-key", agent_framework="langchain")
handler = AgentFlowCallbackHandler(af)

result = chain.invoke(
    {"input": "Hello"},
    config={"callbacks": [handler]}
)
```

### CrewAI

```python
from agentflow_sdk import AgentFlow
from agentflow_sdk.integrations.crewai import instrument_crewai

af = AgentFlow(api_key="your-api-key", agent_framework="crewai")
instrument_crewai(af)

# All crew.kickoff() calls are now automatically traced
crew = Crew(agents=[...], tasks=[...])
result = crew.kickoff()
```

### OpenAI Agents SDK

```python
from agentflow_sdk import AgentFlow
from agentflow_sdk.integrations.openai import AgentFlowOpenAITracer

af = AgentFlow(api_key="your-api-key", agent_framework="openai-agents")
tracer = AgentFlowOpenAITracer(af)
tracer.install()

# All OpenAI Agent runs are now automatically traced
```

## Error Handling

Exceptions are automatically captured and the span/trace status is set to `"error"`:

```python
with af.trace("my-agent") as trace:
    with trace.span("risky-call", kind="tool") as span:
        result = might_fail()   # if this raises, span.status = "error"
    # exception propagates normally
```

## License

MIT
