"use client";

import type { Span } from "@/types/trace";

const KIND_COLORS: Record<string, string> = {
  llm: "bg-blue-500",
  tool: "bg-emerald-500",
  agent: "bg-purple-500",
  chain: "bg-slate-500",
  retriever: "bg-amber-500",
  custom: "bg-slate-400",
};

interface SpanRowProps {
  span: Span;
  depth: number;
  minTime: number;
  totalDuration: number;
  selected: boolean;
  onSelect: (span: Span) => void;
}

export function SpanRow({ span, depth, minTime, totalDuration, selected, onSelect }: SpanRowProps) {
  const startMs = new Date(span.started_at).getTime() - minTime;
  const durMs = span.latency_ms ?? (span.ended_at ? new Date(span.ended_at).getTime() - new Date(span.started_at).getTime() : 50);

  const leftPct = totalDuration > 0 ? (startMs / totalDuration) * 100 : 0;
  const widthPct = totalDuration > 0 ? Math.max((durMs / totalDuration) * 100, 0.5) : 0.5;

  const color = KIND_COLORS[span.kind] ?? "bg-slate-400";

  return (
    <div
      className={`flex items-center gap-2 px-3 py-1.5 cursor-pointer hover:bg-slate-800/60 ${selected ? "bg-slate-800" : ""}`}
      onClick={() => onSelect(span)}
    >
      {/* Name column */}
      <div
        className="flex-shrink-0 flex items-center gap-1.5 text-xs"
        style={{ width: 240, paddingLeft: depth * 16 }}
      >
        <span className={`inline-block h-2 w-2 rounded-sm flex-shrink-0 ${color}`} />
        <span className="truncate text-slate-300" title={span.name}>{span.name}</span>
      </div>

      {/* Bar column */}
      <div className="flex-1 relative h-5">
        <div
          className={`absolute top-0.5 h-4 rounded-sm ${color} opacity-80`}
          style={{ left: `${leftPct}%`, width: `${widthPct}%`, minWidth: 4 }}
        >
          {widthPct > 8 && (
            <span className="absolute inset-0 flex items-center px-1 text-[10px] text-white font-medium truncate">
              {durMs >= 1000 ? `${(durMs / 1000).toFixed(1)}s` : `${Math.round(durMs)}ms`}
            </span>
          )}
        </div>
      </div>

      {/* Duration */}
      <div className="flex-shrink-0 w-16 text-right text-xs text-slate-500">
        {durMs >= 1000 ? `${(durMs / 1000).toFixed(2)}s` : `${Math.round(durMs)}ms`}
      </div>
    </div>
  );
}
