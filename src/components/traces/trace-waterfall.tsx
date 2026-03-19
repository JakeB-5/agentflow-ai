"use client";

import { useState } from "react";
import type { Span } from "@/types/trace";
import { SpanRow } from "./span-row";

interface SpanNode extends Span {
  children: SpanNode[];
}

function buildTree(spans: Span[]): SpanNode[] {
  const map = new Map<string, SpanNode>();
  spans.forEach((s) => map.set(s.id, { ...s, children: [] }));

  const roots: SpanNode[] = [];
  map.forEach((node) => {
    if (node.parent_span_id && map.has(node.parent_span_id)) {
      map.get(node.parent_span_id)!.children.push(node);
    } else {
      roots.push(node);
    }
  });

  // Sort by start time
  const sort = (nodes: SpanNode[]) => {
    nodes.sort((a, b) => new Date(a.started_at).getTime() - new Date(b.started_at).getTime());
    nodes.forEach((n) => sort(n.children));
  };
  sort(roots);
  return roots;
}

function flattenTree(nodes: SpanNode[], depth = 0): Array<{ span: SpanNode; depth: number }> {
  const result: Array<{ span: SpanNode; depth: number }> = [];
  nodes.forEach((node) => {
    result.push({ span: node, depth });
    result.push(...flattenTree(node.children, depth + 1));
  });
  return result;
}

interface TraceWaterfallProps {
  spans: Span[];
  selectedSpanId?: string | null;
  onSelectSpan: (span: Span) => void;
}

export function TraceWaterfall({ spans, selectedSpanId, onSelectSpan }: TraceWaterfallProps) {
  const tree = buildTree(spans);
  const flat = flattenTree(tree);

  const times = spans.map((s) => new Date(s.started_at).getTime());
  const endTimes = spans.map((s) =>
    s.ended_at
      ? new Date(s.ended_at).getTime()
      : new Date(s.started_at).getTime() + (s.latency_ms ?? 50)
  );

  const minTime = Math.min(...times);
  const maxTime = Math.max(...endTimes);
  const totalDuration = maxTime - minTime || 1;

  return (
    <div className="rounded-md border border-slate-800 bg-slate-900 overflow-auto">
      {/* Header */}
      <div className="flex items-center gap-2 border-b border-slate-800 px-3 py-2">
        <div className="flex-shrink-0 text-xs font-medium text-slate-500" style={{ width: 240 }}>
          Span
        </div>
        <div className="flex-1 text-xs font-medium text-slate-500">Timeline</div>
        <div className="flex-shrink-0 w-16 text-right text-xs font-medium text-slate-500">Duration</div>
      </div>

      {/* Rows */}
      <div className="divide-y divide-slate-800/50">
        {flat.map(({ span, depth }) => (
          <SpanRow
            key={span.id}
            span={span}
            depth={depth}
            minTime={minTime}
            totalDuration={totalDuration}
            selected={span.id === selectedSpanId}
            onSelect={onSelectSpan}
          />
        ))}
        {flat.length === 0 && (
          <div className="py-8 text-center text-sm text-slate-500">No spans recorded</div>
        )}
      </div>
    </div>
  );
}
