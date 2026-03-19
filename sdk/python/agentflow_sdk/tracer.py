"""Tracer: context-managed trace and span recording for AgentFlow SDK."""
from __future__ import annotations

import contextvars
import datetime
import functools
import logging
import traceback
from typing import Any, Callable, Dict, List, Literal, Optional

from ulid import ULID

from .exporters import BatchExporter
from .models import SpanPayload, TracePayload

logger = logging.getLogger(__name__)

# Context variable holding the current active span ID
_current_span_id: contextvars.ContextVar[Optional[str]] = contextvars.ContextVar(
    "agentflow_current_span_id", default=None
)

# Context variable holding the current trace ID
_current_trace_id: contextvars.ContextVar[Optional[str]] = contextvars.ContextVar(
    "agentflow_current_trace_id", default=None
)


def _now_iso() -> str:
    return datetime.datetime.now(datetime.timezone.utc).isoformat().replace("+00:00", "Z")


def _new_id() -> str:
    return str(ULID())


class SpanContext:
    """Context manager for a single span within a trace."""

    def __init__(
        self,
        name: str,
        kind: Literal["llm", "tool", "agent", "chain", "retriever", "custom"],
        trace_id: str,
        parent_span_id: Optional[str],
        exporter: BatchExporter,
        trace_context: "TraceContext",
    ) -> None:
        self._name = name
        self._kind = kind
        self._trace_id = trace_id
        self._parent_span_id = parent_span_id
        self._exporter = exporter
        self._trace_context = trace_context

        self._span_id = _new_id()
        self._started_at: Optional[str] = None
        self._ended_at: Optional[str] = None
        self._input: Optional[Any] = None
        self._output: Optional[Any] = None
        self._model: Optional[str] = None
        self._tokens_input: Optional[int] = None
        self._tokens_output: Optional[int] = None
        self._error: Optional[str] = None
        self._metadata: Optional[Dict[str, Any]] = None
        self._status: Literal["completed", "error", "pending"] = "completed"

        self._token_prev_span: Optional[contextvars.Token] = None
        self._child_spans: List[SpanPayload] = []

    def set_input(self, value: Any) -> "SpanContext":
        self._input = value
        return self

    def set_output(self, value: Any) -> "SpanContext":
        self._output = value
        return self

    def set_model(self, model: str) -> "SpanContext":
        self._model = model
        return self

    def set_tokens(self, input_tokens: Optional[int] = None, output_tokens: Optional[int] = None) -> "SpanContext":
        if input_tokens is not None:
            self._tokens_input = input_tokens
        if output_tokens is not None:
            self._tokens_output = output_tokens
        return self

    def set_metadata(self, metadata: Dict[str, Any]) -> "SpanContext":
        self._metadata = metadata
        return self

    def span(
        self,
        name: str,
        kind: Literal["llm", "tool", "agent", "chain", "retriever", "custom"] = "custom",
    ) -> "SpanContext":
        """Create a child span under this span."""
        child = SpanContext(
            name=name,
            kind=kind,
            trace_id=self._trace_id,
            parent_span_id=self._span_id,
            exporter=self._exporter,
            trace_context=self._trace_context,
        )
        return child

    def __enter__(self) -> "SpanContext":
        self._started_at = _now_iso()
        self._token_prev_span = _current_span_id.set(self._span_id)
        return self

    def __exit__(self, exc_type: Any, exc_val: Any, exc_tb: Any) -> bool:
        self._ended_at = _now_iso()

        if exc_type is not None:
            self._status = "error"
            self._error = "".join(traceback.format_exception(exc_type, exc_val, exc_tb))

        # Restore previous span context
        if self._token_prev_span is not None:
            _current_span_id.reset(self._token_prev_span)

        payload = SpanPayload(
            spanId=self._span_id,
            traceId=self._trace_id,
            parentSpanId=self._parent_span_id,
            name=self._name,
            kind=self._kind,
            status=self._status,
            startedAt=self._started_at,
            endedAt=self._ended_at,
            input=self._input,
            output=self._output,
            model=self._model,
            tokensInput=self._tokens_input,
            tokensOutput=self._tokens_output,
            error=self._error,
            metadata=self._metadata,
        )

        # Register this span with the parent trace context
        self._trace_context._register_span(payload)

        return False  # Do not suppress exceptions


class TraceContext:
    """Context manager for a complete trace."""

    def __init__(
        self,
        name: str,
        exporter: BatchExporter,
        agent_name: Optional[str] = None,
        agent_framework: Optional[str] = None,
    ) -> None:
        self._name = name
        self._exporter = exporter
        self._agent_name = agent_name
        self._agent_framework = agent_framework

        self._trace_id = _new_id()
        self._started_at: Optional[str] = None
        self._ended_at: Optional[str] = None
        self._input: Optional[Any] = None
        self._output: Optional[Any] = None
        self._error: Optional[str] = None
        self._metadata: Optional[Dict[str, Any]] = None
        self._status: Literal["completed", "error", "pending"] = "completed"

        self._spans: List[SpanPayload] = []
        self._spans_lock = __import__("threading").Lock()

        self._token_trace: Optional[contextvars.Token] = None
        self._token_span: Optional[contextvars.Token] = None

    def set_input(self, value: Any) -> "TraceContext":
        self._input = value
        return self

    def set_output(self, value: Any) -> "TraceContext":
        self._output = value
        return self

    def set_metadata(self, metadata: Dict[str, Any]) -> "TraceContext":
        self._metadata = metadata
        return self

    def span(
        self,
        name: str,
        kind: Literal["llm", "tool", "agent", "chain", "retriever", "custom"] = "custom",
    ) -> SpanContext:
        """Create a top-level span under this trace."""
        return SpanContext(
            name=name,
            kind=kind,
            trace_id=self._trace_id,
            parent_span_id=_current_span_id.get(),
            exporter=self._exporter,
            trace_context=self,
        )

    def _register_span(self, span: SpanPayload) -> None:
        """Called by SpanContext on exit to register the completed span."""
        with self._spans_lock:
            self._spans.append(span)

    def __enter__(self) -> "TraceContext":
        self._started_at = _now_iso()
        self._token_trace = _current_trace_id.set(self._trace_id)
        self._token_span = _current_span_id.set(None)
        return self

    def __exit__(self, exc_type: Any, exc_val: Any, exc_tb: Any) -> bool:
        self._ended_at = _now_iso()

        if exc_type is not None:
            self._status = "error"
            self._error = "".join(traceback.format_exception(exc_type, exc_val, exc_tb))

        # Restore context
        if self._token_trace is not None:
            _current_trace_id.reset(self._token_trace)
        if self._token_span is not None:
            _current_span_id.reset(self._token_span)

        with self._spans_lock:
            spans_copy = list(self._spans)

        trace_payload = TracePayload(
            traceId=self._trace_id,
            name=self._name,
            agentName=self._agent_name,
            agentFramework=self._agent_framework,
            status=self._status,
            startedAt=self._started_at,
            endedAt=self._ended_at,
            input=self._input,
            output=self._output,
            error=self._error,
            metadata=self._metadata,
            spans=spans_copy if spans_copy else None,
        )

        try:
            self._exporter.add(trace_payload)
        except Exception as exc:
            logger.error("Failed to enqueue trace: %s", exc)

        return False  # Do not suppress exceptions

    def __call__(self, func: Callable) -> Callable:
        """Allow TraceContext to be used as a decorator: @af.trace('name')."""
        @functools.wraps(func)
        def wrapper(*args: Any, **kwargs: Any) -> Any:
            with self:
                return func(*args, **kwargs)
        return wrapper
