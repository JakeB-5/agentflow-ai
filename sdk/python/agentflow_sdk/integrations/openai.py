"""OpenAI Agents SDK integration for AgentFlow SDK."""
from __future__ import annotations

import logging
from typing import Any, Optional

logger = logging.getLogger(__name__)

try:
    from openai.agents import tracing as _openai_tracing  # type: ignore[import]
    _OPENAI_AGENTS_AVAILABLE = True
except ImportError:
    _OPENAI_AGENTS_AVAILABLE = False


class AgentFlowOpenAITracer:
    """Hook into OpenAI Agents SDK tracing to record spans to AgentFlow.

    Usage::

        from agentflow_sdk import AgentFlow
        from agentflow_sdk.integrations.openai import AgentFlowOpenAITracer

        af = AgentFlow(api_key="...", endpoint="...")
        tracer = AgentFlowOpenAITracer(af)
        tracer.install()
    """

    def __init__(self, client: Any) -> None:
        if not _OPENAI_AGENTS_AVAILABLE:
            raise ImportError(
                "openai[agents] is required for AgentFlowOpenAITracer. "
                "Install it with: pip install agentflow-sdk[openai]"
            )
        self._client = client
        self._active_traces: dict = {}
        self._active_spans: dict = {}

    def install(self) -> None:
        """Register this tracer as an OpenAI Agents SDK trace processor."""
        try:
            _openai_tracing.add_trace_processor(self)
            logger.info("AgentFlow: OpenAI Agents SDK tracer installed.")
        except Exception as exc:
            logger.warning("AgentFlow: Failed to install OpenAI tracer: %s", exc)

    # OpenAI Agents SDK trace processor interface
    def on_trace_start(self, trace: Any) -> None:
        trace_id = getattr(trace, "trace_id", str(id(trace)))
        name = getattr(trace, "name", "openai-agent")
        ctx = self._client.trace(name)
        ctx.__enter__()
        self._active_traces[trace_id] = ctx

    def on_trace_end(self, trace: Any) -> None:
        trace_id = getattr(trace, "trace_id", str(id(trace)))
        ctx = self._active_traces.pop(trace_id, None)
        if ctx is not None:
            ctx.__exit__(None, None, None)

    def on_span_start(self, span: Any) -> None:
        span_id = getattr(span, "span_id", str(id(span)))
        trace_id = getattr(span, "trace_id", None)
        trace_ctx = self._active_traces.get(trace_id) if trace_id else None
        if trace_ctx is None:
            return

        kind = _map_openai_span_kind(getattr(span, "span_type", None))
        name = getattr(span, "name", "span")
        span_ctx = trace_ctx.span(name, kind=kind)
        span_ctx.__enter__()
        self._active_spans[span_id] = span_ctx

    def on_span_end(self, span: Any) -> None:
        span_id = getattr(span, "span_id", str(id(span)))
        span_ctx = self._active_spans.pop(span_id, None)
        if span_ctx is not None:
            output = getattr(span, "output", None)
            if output is not None:
                span_ctx.set_output(output)
            span_ctx.__exit__(None, None, None)


def _map_openai_span_kind(span_type: Optional[str]) -> str:
    """Map OpenAI span types to AgentFlow span kinds."""
    mapping = {
        "llm": "llm",
        "tool": "tool",
        "agent": "agent",
        "retrieval": "retrieval",
    }
    return mapping.get(span_type or "", "custom")
