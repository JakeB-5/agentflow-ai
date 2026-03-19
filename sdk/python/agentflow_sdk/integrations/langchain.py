"""LangChain integration for AgentFlow SDK."""
from __future__ import annotations

import logging
from typing import Any, Dict, List, Optional, Union
from uuid import UUID

logger = logging.getLogger(__name__)

try:
    from langchain_core.callbacks.base import BaseCallbackHandler
    from langchain_core.outputs import LLMResult
    _LANGCHAIN_AVAILABLE = True
except ImportError:
    _LANGCHAIN_AVAILABLE = False
    BaseCallbackHandler = object  # type: ignore[assignment,misc]


class AgentFlowCallbackHandler(BaseCallbackHandler):
    """LangChain callback handler that records traces to AgentFlow.

    Usage::

        from agentflow_sdk import AgentFlow
        from agentflow_sdk.integrations.langchain import AgentFlowCallbackHandler

        af = AgentFlow(api_key="...", endpoint="...")
        handler = AgentFlowCallbackHandler(af)

        chain.invoke({"input": "..."}, config={"callbacks": [handler]})
    """

    def __init__(self, client: Any) -> None:
        if not _LANGCHAIN_AVAILABLE:
            raise ImportError(
                "langchain-core is required for AgentFlowCallbackHandler. "
                "Install it with: pip install agentflow-sdk[langchain]"
            )
        super().__init__()
        self._client = client
        self._active_spans: Dict[str, Any] = {}
        self._active_traces: Dict[str, Any] = {}

    def on_llm_start(
        self,
        serialized: Dict[str, Any],
        prompts: List[str],
        *,
        run_id: UUID,
        parent_run_id: Optional[UUID] = None,
        **kwargs: Any,
    ) -> None:
        """Start a span when an LLM call begins."""
        trace_id = str(parent_run_id or run_id)
        if trace_id not in self._active_traces:
            trace_ctx = self._client.trace(f"langchain-{serialized.get('name', 'llm')}")
            trace_ctx.__enter__()
            self._active_traces[trace_id] = trace_ctx

        trace_ctx = self._active_traces[trace_id]
        span = trace_ctx.span(serialized.get("name", "llm-call"), kind="llm")
        span.__enter__()
        span.set_input(prompts)
        self._active_spans[str(run_id)] = span

    def on_llm_end(
        self,
        response: Any,
        *,
        run_id: UUID,
        parent_run_id: Optional[UUID] = None,
        **kwargs: Any,
    ) -> None:
        """End a span when an LLM call finishes."""
        span = self._active_spans.pop(str(run_id), None)
        if span is not None:
            try:
                # Extract text output from LLMResult
                output = None
                if hasattr(response, "generations") and response.generations:
                    gen = response.generations[0]
                    if gen and hasattr(gen[0], "text"):
                        output = gen[0].text
                span.set_output(output)

                # Extract token usage if available
                if hasattr(response, "llm_output") and response.llm_output:
                    usage = response.llm_output.get("token_usage", {})
                    span.set_tokens(
                        input_tokens=usage.get("prompt_tokens"),
                        output_tokens=usage.get("completion_tokens"),
                    )
            finally:
                span.__exit__(None, None, None)

        # End trace if this was the root
        if parent_run_id is None:
            trace_ctx = self._active_traces.pop(str(run_id), None)
            if trace_ctx is not None:
                trace_ctx.__exit__(None, None, None)

    def on_llm_error(
        self,
        error: Union[Exception, KeyboardInterrupt],
        *,
        run_id: UUID,
        parent_run_id: Optional[UUID] = None,
        **kwargs: Any,
    ) -> None:
        """Handle LLM errors."""
        span = self._active_spans.pop(str(run_id), None)
        if span is not None:
            span.__exit__(type(error), error, None)

        if parent_run_id is None:
            trace_ctx = self._active_traces.pop(str(run_id), None)
            if trace_ctx is not None:
                trace_ctx.__exit__(type(error), error, None)

    def on_tool_start(
        self,
        serialized: Dict[str, Any],
        input_str: str,
        *,
        run_id: UUID,
        parent_run_id: Optional[UUID] = None,
        **kwargs: Any,
    ) -> None:
        """Start a span for a tool invocation."""
        trace_id = str(parent_run_id or run_id)
        trace_ctx = self._active_traces.get(trace_id)
        if trace_ctx is None:
            trace_ctx = self._client.trace(f"langchain-tool-{serialized.get('name', 'tool')}")
            trace_ctx.__enter__()
            self._active_traces[trace_id] = trace_ctx

        span = trace_ctx.span(serialized.get("name", "tool-call"), kind="tool")
        span.__enter__()
        span.set_input(input_str)
        self._active_spans[str(run_id)] = span

    def on_tool_end(
        self,
        output: str,
        *,
        run_id: UUID,
        parent_run_id: Optional[UUID] = None,
        **kwargs: Any,
    ) -> None:
        """End a span for a tool invocation."""
        span = self._active_spans.pop(str(run_id), None)
        if span is not None:
            span.set_output(output)
            span.__exit__(None, None, None)

        if parent_run_id is None:
            trace_ctx = self._active_traces.pop(str(run_id), None)
            if trace_ctx is not None:
                trace_ctx.__exit__(None, None, None)

    def on_tool_error(
        self,
        error: Union[Exception, KeyboardInterrupt],
        *,
        run_id: UUID,
        parent_run_id: Optional[UUID] = None,
        **kwargs: Any,
    ) -> None:
        """Handle tool errors."""
        span = self._active_spans.pop(str(run_id), None)
        if span is not None:
            span.__exit__(type(error), error, None)

        if parent_run_id is None:
            trace_ctx = self._active_traces.pop(str(run_id), None)
            if trace_ctx is not None:
                trace_ctx.__exit__(type(error), error, None)
