"""AgentFlow main client."""
from __future__ import annotations

from typing import Optional

from .exporters import BatchExporter
from .tracer import TraceContext


class AgentFlow:
    """Main client for the AgentFlow observability SDK.

    Usage::

        af = AgentFlow(api_key="...", endpoint="https://your-agentflow.com")

        # As a context manager
        with af.trace("my-agent-run") as t:
            t.set_input({"query": "..."})
            with t.span("llm-call", kind="llm") as s:
                s.set_model("gpt-4o")
                # ... call LLM ...
                s.set_output("answer")
            t.set_output("done")

        # As a decorator
        @af.trace("my-agent-run")
        def run_agent(query: str):
            ...
    """

    def __init__(
        self,
        api_key: str,
        endpoint: str = "https://api.agentflow.ai",
        batch_size: int = 10,
        flush_interval: float = 5.0,
        agent_name: Optional[str] = None,
        agent_framework: Optional[str] = None,
    ) -> None:
        self._api_key = api_key
        self._endpoint = endpoint
        self._agent_name = agent_name
        self._agent_framework = agent_framework

        self._exporter = BatchExporter(
            endpoint=endpoint,
            api_key=api_key,
            batch_size=batch_size,
            flush_interval=flush_interval,
        )

    def trace(self, name: str) -> TraceContext:
        """Return a TraceContext that can be used as a context manager or decorator."""
        return TraceContext(
            name=name,
            exporter=self._exporter,
            agent_name=self._agent_name,
            agent_framework=self._agent_framework,
        )

    def shutdown(self) -> None:
        """Flush all pending traces and stop the background exporter thread."""
        self._exporter.shutdown()

    def __enter__(self) -> "AgentFlow":
        return self

    def __exit__(self, exc_type, exc_val, exc_tb) -> bool:
        self.shutdown()
        return False
