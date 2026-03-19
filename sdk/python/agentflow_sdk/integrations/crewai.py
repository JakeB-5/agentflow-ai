"""CrewAI integration for AgentFlow SDK."""
from __future__ import annotations

import logging
from typing import Any

logger = logging.getLogger(__name__)

try:
    import crewai  # noqa: F401
    _CREWAI_AVAILABLE = True
except ImportError:
    _CREWAI_AVAILABLE = False


def instrument_crewai(client: Any) -> None:
    """Monkey-patch CrewAI to auto-trace crew executions.

    Usage::

        from agentflow_sdk import AgentFlow
        from agentflow_sdk.integrations.crewai import instrument_crewai

        af = AgentFlow(api_key="...", endpoint="...")
        instrument_crewai(af)

        # All subsequent crew.kickoff() calls will be automatically traced
    """
    if not _CREWAI_AVAILABLE:
        raise ImportError(
            "crewai is required for instrument_crewai. "
            "Install it with: pip install agentflow-sdk[crewai]"
        )

    try:
        from crewai import Crew

        original_kickoff = Crew.kickoff

        def patched_kickoff(self: Any, *args: Any, **kwargs: Any) -> Any:
            crew_name = getattr(self, "name", None) or "crewai-crew"
            with client.trace(crew_name) as trace_ctx:
                trace_ctx.set_metadata({
                    "framework": "crewai",
                    "num_agents": len(getattr(self, "agents", [])),
                    "num_tasks": len(getattr(self, "tasks", [])),
                })
                result = original_kickoff(self, *args, **kwargs)
                trace_ctx.set_output(str(result) if result is not None else None)
            return result

        Crew.kickoff = patched_kickoff
        logger.info("AgentFlow: CrewAI instrumentation applied.")

    except Exception as exc:
        logger.warning("AgentFlow: Failed to instrument CrewAI: %s", exc)
