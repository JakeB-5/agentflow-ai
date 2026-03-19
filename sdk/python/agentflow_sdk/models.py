"""Pydantic v2 models for AgentFlow SDK."""
from __future__ import annotations

from typing import Any, Dict, List, Literal, Optional
from pydantic import BaseModel, Field


class SpanPayload(BaseModel):
    """Represents a single span within a trace."""

    span_id: str = Field(..., alias="spanId")
    trace_id: str = Field(..., alias="traceId")
    parent_span_id: Optional[str] = Field(None, alias="parentSpanId")
    name: str
    kind: Literal["llm", "tool", "agent", "chain", "retriever", "custom"] = "custom"
    status: Literal["completed", "error", "pending"] = "completed"
    started_at: str = Field(..., alias="startedAt")
    ended_at: Optional[str] = Field(None, alias="endedAt")
    input: Optional[Any] = None
    output: Optional[Any] = None
    model: Optional[str] = None
    tokens_input: Optional[int] = Field(None, alias="tokensInput")
    tokens_output: Optional[int] = Field(None, alias="tokensOutput")
    error: Optional[str] = None
    metadata: Optional[Dict[str, Any]] = None

    model_config = {"populate_by_name": True}

    def to_dict(self) -> Dict[str, Any]:
        return self.model_dump(by_alias=True, exclude_none=True)


class TracePayload(BaseModel):
    """Represents a complete trace with nested spans."""

    trace_id: str = Field(..., alias="traceId")
    name: str
    agent_name: Optional[str] = Field(None, alias="agentName")
    agent_framework: Optional[str] = Field(None, alias="agentFramework")
    status: Literal["completed", "error", "pending"] = "completed"
    started_at: str = Field(..., alias="startedAt")
    ended_at: Optional[str] = Field(None, alias="endedAt")
    input: Optional[Any] = None
    output: Optional[Any] = None
    error: Optional[str] = None
    metadata: Optional[Dict[str, Any]] = None
    spans: Optional[List[SpanPayload]] = None

    model_config = {"populate_by_name": True}

    def to_dict(self) -> Dict[str, Any]:
        result = self.model_dump(by_alias=True, exclude_none=True)
        if self.spans:
            result["spans"] = [s.to_dict() for s in self.spans]
        return result


class IngestRequest(BaseModel):
    """Request payload for the /api/v1/ingest endpoint."""

    traces: List[TracePayload] = Field(default_factory=list)

    def to_dict(self) -> Dict[str, Any]:
        return {
            "traces": [t.to_dict() for t in self.traces]
        }
