"""Tests for AgentFlow client."""
from __future__ import annotations

from unittest.mock import MagicMock, patch

import pytest

from agentflow_sdk import AgentFlow
from agentflow_sdk.tracer import TraceContext


class TestAgentFlowInit:
    def test_default_initialization(self):
        af = AgentFlow(api_key="test-key")
        assert af._api_key == "test-key"
        assert af._endpoint == "https://api.agentflow.ai"
        assert af._agent_name is None
        assert af._agent_framework is None
        af.shutdown()

    def test_custom_initialization(self):
        af = AgentFlow(
            api_key="test-key",
            endpoint="http://localhost:8080",
            batch_size=5,
            flush_interval=2.0,
            agent_name="my-agent",
            agent_framework="crewai",
        )
        assert af._endpoint == "http://localhost:8080"
        assert af._agent_name == "my-agent"
        assert af._agent_framework == "crewai"
        af.shutdown()

    def test_context_manager(self):
        with AgentFlow(api_key="test-key") as af:
            assert af._api_key == "test-key"

    def test_trace_returns_trace_context(self):
        af = AgentFlow(api_key="test-key")
        ctx = af.trace("my-trace")
        assert isinstance(ctx, TraceContext)
        af.shutdown()

    def test_trace_propagates_agent_info(self):
        af = AgentFlow(
            api_key="test-key",
            agent_name="bot",
            agent_framework="langchain",
        )
        ctx = af.trace("my-trace")
        assert ctx._agent_name == "bot"
        assert ctx._agent_framework == "langchain"
        af.shutdown()

    def test_shutdown_flushes_exporter(self):
        af = AgentFlow(api_key="test-key")
        with patch.object(af._exporter, "shutdown") as mock_shutdown:
            af.shutdown()
            mock_shutdown.assert_called_once()
