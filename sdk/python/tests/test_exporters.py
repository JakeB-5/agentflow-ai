"""Tests for BatchExporter."""
from __future__ import annotations

import time
from unittest.mock import MagicMock, patch

import pytest
import httpx

from agentflow_sdk.exporters import BatchExporter
from agentflow_sdk.models import TracePayload


def make_payload(name: str = "test-trace") -> TracePayload:
    return TracePayload(
        traceId="trace-123",
        name=name,
        status="completed",
        startedAt="2024-01-01T00:00:00Z",
        endedAt="2024-01-01T00:00:01Z",
    )


class TestBatchExporter:
    def test_add_enqueues_payload(self):
        exporter = BatchExporter(
            endpoint="http://localhost:8080",
            api_key="test-key",
            batch_size=100,
            flush_interval=60.0,
        )
        try:
            payload = make_payload()
            exporter.add(payload)
            assert exporter._queue.qsize() == 1
        finally:
            exporter._shutdown_event.set()

    def test_flush_sends_batch(self):
        exporter = BatchExporter(
            endpoint="http://localhost:8080",
            api_key="test-key",
            batch_size=100,
            flush_interval=60.0,
        )
        try:
            with patch("httpx.Client") as mock_client_cls:
                mock_response = MagicMock()
                mock_response.raise_for_status = MagicMock()
                mock_client = MagicMock()
                mock_client.__enter__ = MagicMock(return_value=mock_client)
                mock_client.__exit__ = MagicMock(return_value=False)
                mock_client.post = MagicMock(return_value=mock_response)
                mock_client_cls.return_value = mock_client

                exporter.add(make_payload("trace-1"))
                exporter.add(make_payload("trace-2"))
                exporter.flush()

                assert mock_client.post.called
                call_kwargs = mock_client.post.call_args
                assert call_kwargs is not None
        finally:
            exporter._shutdown_event.set()

    def test_flush_sends_correct_endpoint(self):
        exporter = BatchExporter(
            endpoint="http://localhost:8080",
            api_key="test-key",
            batch_size=100,
            flush_interval=60.0,
        )
        try:
            with patch("httpx.Client") as mock_client_cls:
                mock_response = MagicMock()
                mock_response.raise_for_status = MagicMock()
                mock_client = MagicMock()
                mock_client.__enter__ = MagicMock(return_value=mock_client)
                mock_client.__exit__ = MagicMock(return_value=False)
                mock_client.post = MagicMock(return_value=mock_response)
                mock_client_cls.return_value = mock_client

                exporter.add(make_payload())
                exporter.flush()

                url = mock_client.post.call_args[0][0]
                assert url == "http://localhost:8080/api/v1/ingest"
        finally:
            exporter._shutdown_event.set()

    def test_flush_sends_auth_header(self):
        exporter = BatchExporter(
            endpoint="http://localhost:8080",
            api_key="secret-key",
            batch_size=100,
            flush_interval=60.0,
        )
        try:
            with patch("httpx.Client") as mock_client_cls:
                mock_response = MagicMock()
                mock_response.raise_for_status = MagicMock()
                mock_client = MagicMock()
                mock_client.__enter__ = MagicMock(return_value=mock_client)
                mock_client.__exit__ = MagicMock(return_value=False)
                mock_client.post = MagicMock(return_value=mock_response)
                mock_client_cls.return_value = mock_client

                exporter.add(make_payload())
                exporter.flush()

                headers = mock_client.post.call_args[1]["headers"]
                assert headers["X-API-Key"] == "secret-key"
        finally:
            exporter._shutdown_event.set()

    def test_auto_flush_on_batch_size(self):
        exporter = BatchExporter(
            endpoint="http://localhost:8080",
            api_key="test-key",
            batch_size=3,
            flush_interval=60.0,
        )
        try:
            with patch.object(exporter, "_do_flush") as mock_flush:
                exporter.add(make_payload("t1"))
                exporter.add(make_payload("t2"))
                exporter.add(make_payload("t3"))  # triggers auto-flush at batch_size
                assert mock_flush.called
        finally:
            exporter._shutdown_event.set()

    def test_shutdown_flushes_remaining(self):
        exporter = BatchExporter(
            endpoint="http://localhost:8080",
            api_key="test-key",
            batch_size=100,
            flush_interval=60.0,
        )
        with patch("httpx.Client") as mock_client_cls:
            mock_response = MagicMock()
            mock_response.raise_for_status = MagicMock()
            mock_client = MagicMock()
            mock_client.__enter__ = MagicMock(return_value=mock_client)
            mock_client.__exit__ = MagicMock(return_value=False)
            mock_client.post = MagicMock(return_value=mock_response)
            mock_client_cls.return_value = mock_client

            exporter.add(make_payload("remaining"))
            exporter.shutdown()

            assert exporter._queue.empty()

    def test_network_error_does_not_crash(self):
        exporter = BatchExporter(
            endpoint="http://localhost:8080",
            api_key="test-key",
            batch_size=100,
            flush_interval=60.0,
        )
        try:
            with patch("httpx.Client") as mock_client_cls:
                mock_client = MagicMock()
                mock_client.__enter__ = MagicMock(return_value=mock_client)
                mock_client.__exit__ = MagicMock(return_value=False)
                mock_client.post = MagicMock(side_effect=httpx.ConnectError("connection refused"))
                mock_client_cls.return_value = mock_client

                exporter.add(make_payload())
                # Should not raise
                exporter.flush()
        finally:
            exporter._shutdown_event.set()

    def test_strips_trailing_slash_from_endpoint(self):
        exporter = BatchExporter(
            endpoint="http://localhost:8080/",
            api_key="test-key",
        )
        exporter._shutdown_event.set()
        assert exporter._endpoint == "http://localhost:8080/api/v1/ingest"
