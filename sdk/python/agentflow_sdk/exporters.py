"""BatchExporter: thread-safe batching and HTTP export for AgentFlow SDK."""
from __future__ import annotations

import logging
import queue
import threading
import time
from typing import Any, Dict, Optional

import httpx

from .models import TracePayload

logger = logging.getLogger(__name__)


class BatchExporter:
    """Thread-safe exporter that batches traces and sends them periodically."""

    def __init__(
        self,
        endpoint: str,
        api_key: str,
        batch_size: int = 10,
        flush_interval: float = 5.0,
    ) -> None:
        self._endpoint = endpoint.rstrip("/") + "/api/v1/ingest"
        self._api_key = api_key
        self._batch_size = batch_size
        self._flush_interval = flush_interval

        self._queue: queue.Queue[TracePayload] = queue.Queue()
        self._lock = threading.Lock()
        self._shutdown_event = threading.Event()

        self._thread = threading.Thread(target=self._run, daemon=True, name="agentflow-exporter")
        self._thread.start()

    def add(self, payload: TracePayload) -> None:
        """Enqueue a trace payload for batched export."""
        self._queue.put(payload)
        # Flush immediately if batch is full
        if self._queue.qsize() >= self._batch_size:
            self._do_flush()

    def flush(self) -> None:
        """Send all queued payloads immediately."""
        self._do_flush()

    def shutdown(self) -> None:
        """Flush remaining payloads and stop the background thread."""
        self._shutdown_event.set()
        self._do_flush()
        self._thread.join(timeout=10.0)

    def _run(self) -> None:
        """Background thread: flush periodically."""
        while not self._shutdown_event.is_set():
            self._shutdown_event.wait(timeout=self._flush_interval)
            self._do_flush()

    def _do_flush(self) -> None:
        """Drain the queue and send each trace individually."""
        with self._lock:
            traces: list[TracePayload] = []
            try:
                while True:
                    item = self._queue.get_nowait()
                    traces.append(item)
            except queue.Empty:
                pass

            for trace in traces:
                self._send(trace)

    def _build_payload(self, trace: TracePayload) -> Dict[str, Any]:
        """Build the API-expected single-trace payload."""
        trace_dict = trace.to_dict()
        # Extract spans separately from trace dict
        spans = trace_dict.pop("spans", []) or []
        # Build trace object without agent fields (they go at top level)
        trace_obj = {
            "id": trace_dict.get("traceId"),
            "name": trace_dict.get("name"),
            "status": trace_dict.get("status"),
            "startedAt": trace_dict.get("startedAt"),
        }
        if "endedAt" in trace_dict:
            trace_obj["endedAt"] = trace_dict["endedAt"]
        if "input" in trace_dict:
            trace_obj["input"] = trace_dict["input"]
        if "output" in trace_dict:
            trace_obj["output"] = trace_dict["output"]
        if "error" in trace_dict:
            trace_obj["error"] = trace_dict["error"]
        if "metadata" in trace_dict:
            trace_obj["metadata"] = trace_dict["metadata"]

        return {
            "agent_name": trace.agent_name,
            "agent_framework": trace.agent_framework,
            "trace": trace_obj,
            "spans": spans,
        }

    def _send(self, trace: TracePayload, attempt: int = 0) -> None:
        """Send a single trace with exponential backoff retry (max 3 attempts)."""
        payload = self._build_payload(trace)
        headers = {
            "X-API-Key": self._api_key,
            "Content-Type": "application/json",
        }
        try:
            with httpx.Client(timeout=10.0) as client:
                response = client.post(self._endpoint, json=payload, headers=headers)
                response.raise_for_status()
        except Exception as exc:
            if attempt < 3:
                wait = 2 ** attempt
                logger.warning(
                    "AgentFlow export attempt %d failed (%s); retrying in %ss",
                    attempt + 1,
                    exc,
                    wait,
                )
                time.sleep(wait)
                self._send(trace, attempt + 1)
            else:
                logger.error(
                    "AgentFlow export failed after 3 retries: %s. Dropping trace.",
                    exc,
                )
