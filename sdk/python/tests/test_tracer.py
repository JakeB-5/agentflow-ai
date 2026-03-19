"""Tests for TraceContext and SpanContext."""
from __future__ import annotations

import time
from unittest.mock import MagicMock, patch

import pytest

from agentflow_sdk.models import SpanPayload, TracePayload
from agentflow_sdk.tracer import SpanContext, TraceContext, _current_span_id, _current_trace_id


def make_mock_exporter():
    exporter = MagicMock()
    exporter.add = MagicMock()
    return exporter


class TestTraceContext:
    def test_basic_trace(self):
        exporter = make_mock_exporter()
        with TraceContext("test-trace", exporter) as tc:
            tc.set_input({"query": "hello"})
            tc.set_output({"answer": "world"})
            tc.set_metadata({"version": "1"})

        exporter.add.assert_called_once()
        payload: TracePayload = exporter.add.call_args[0][0]
        assert payload.name == "test-trace"
        assert payload.input == {"query": "hello"}
        assert payload.output == {"answer": "world"}
        assert payload.metadata == {"version": "1"}
        assert payload.status == "completed"
        assert payload.started_at is not None
        assert payload.ended_at is not None

    def test_trace_with_agent_info(self):
        exporter = make_mock_exporter()
        with TraceContext("test-trace", exporter, agent_name="bot", agent_framework="crewai"):
            pass

        payload: TracePayload = exporter.add.call_args[0][0]
        assert payload.agent_name == "bot"
        assert payload.agent_framework == "crewai"

    def test_trace_captures_exception(self):
        exporter = make_mock_exporter()
        with pytest.raises(ValueError):
            with TraceContext("test-trace", exporter):
                raise ValueError("something went wrong")

        payload: TracePayload = exporter.add.call_args[0][0]
        assert payload.status == "error"
        assert "ValueError" in payload.error
        assert "something went wrong" in payload.error

    def test_trace_timing(self):
        exporter = make_mock_exporter()
        with TraceContext("test-trace", exporter):
            time.sleep(0.01)

        payload: TracePayload = exporter.add.call_args[0][0]
        assert payload.started_at < payload.ended_at

    def test_trace_sets_context_vars(self):
        exporter = make_mock_exporter()
        captured_trace_id = []
        with TraceContext("test-trace", exporter) as tc:
            captured_trace_id.append(_current_trace_id.get())

        assert captured_trace_id[0] == tc._trace_id
        # After exit, context var is restored
        assert _current_trace_id.get() is None

    def test_trace_restores_context_on_exception(self):
        exporter = make_mock_exporter()
        with pytest.raises(RuntimeError):
            with TraceContext("test-trace", exporter):
                raise RuntimeError("boom")

        assert _current_trace_id.get() is None


class TestSpanContext:
    def test_basic_span(self):
        exporter = make_mock_exporter()
        with TraceContext("test-trace", exporter) as tc:
            with tc.span("my-span", kind="llm") as s:
                s.set_input("prompt")
                s.set_output("completion")
                s.set_model("gpt-4o")
                s.set_tokens(input_tokens=10, output_tokens=20)
                s.set_metadata({"temperature": 0.7})

        payload: TracePayload = exporter.add.call_args[0][0]
        assert payload.spans is not None
        assert len(payload.spans) == 1
        span = payload.spans[0]
        assert span.name == "my-span"
        assert span.kind == "llm"
        assert span.input == "prompt"
        assert span.output == "completion"
        assert span.model == "gpt-4o"
        assert span.tokens_input == 10
        assert span.tokens_output == 20
        assert span.metadata == {"temperature": 0.7}
        assert span.status == "completed"
        assert span.trace_id == tc._trace_id

    def test_nested_spans(self):
        exporter = make_mock_exporter()
        with TraceContext("test-trace", exporter) as tc:
            with tc.span("parent-span") as parent:
                with parent.span("child-span", kind="tool") as child:
                    child.set_input("tool input")

        payload: TracePayload = exporter.add.call_args[0][0]
        assert len(payload.spans) == 2

        spans_by_name = {s.name: s for s in payload.spans}
        child_span = spans_by_name["child-span"]
        parent_span = spans_by_name["parent-span"]

        assert child_span.parent_span_id == parent_span.span_id

    def test_span_captures_exception(self):
        exporter = make_mock_exporter()
        with pytest.raises(KeyError):
            with TraceContext("test-trace", exporter) as tc:
                with tc.span("failing-span"):
                    raise KeyError("missing key")

        payload: TracePayload = exporter.add.call_args[0][0]
        span = payload.spans[0]
        assert span.status == "error"
        assert "KeyError" in span.error

    def test_span_timing(self):
        exporter = make_mock_exporter()
        with TraceContext("test-trace", exporter) as tc:
            with tc.span("timed-span"):
                time.sleep(0.01)

        payload: TracePayload = exporter.add.call_args[0][0]
        span = payload.spans[0]
        assert span.started_at < span.ended_at

    def test_span_context_var_restored_after_exit(self):
        exporter = make_mock_exporter()
        outer_span_id = None
        with TraceContext("test-trace", exporter):
            with SpanContext(
                name="outer",
                kind="custom",
                trace_id="t1",
                parent_span_id=None,
                exporter=exporter,
                trace_context=MagicMock(_register_span=MagicMock()),
            ) as outer:
                outer_span_id = outer._span_id
                assert _current_span_id.get() == outer_span_id

        # After exiting, span context is restored to previous value
        assert _current_span_id.get() != outer_span_id or _current_span_id.get() is None

    def test_multiple_sibling_spans(self):
        exporter = make_mock_exporter()
        with TraceContext("test-trace", exporter) as tc:
            with tc.span("span-1"):
                pass
            with tc.span("span-2"):
                pass
            with tc.span("span-3"):
                pass

        payload: TracePayload = exporter.add.call_args[0][0]
        assert len(payload.spans) == 3
        names = {s.name for s in payload.spans}
        assert names == {"span-1", "span-2", "span-3"}
