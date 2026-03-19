"use client";

import type { Span } from "@/types/trace";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const KIND_COLORS: Record<string, string> = {
  llm: "bg-blue-500/10 text-blue-400 border-blue-500/20",
  tool: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
  agent: "bg-purple-500/10 text-purple-400 border-purple-500/20",
  chain: "bg-slate-500/10 text-slate-400 border-slate-500/20",
  retriever: "bg-amber-500/10 text-amber-400 border-amber-500/20",
  custom: "bg-slate-400/10 text-slate-300 border-slate-400/20",
};

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-4 py-1.5 border-b border-slate-800 last:border-0">
      <span className="text-xs text-slate-500 shrink-0">{label}</span>
      <span className="text-xs text-slate-200 text-right">{value}</span>
    </div>
  );
}

function JsonBlock({ value }: { value: unknown }) {
  if (value == null) return <span className="text-slate-500 text-xs">—</span>;
  let text: string;
  try {
    text = typeof value === "string" ? value : JSON.stringify(value, null, 2);
  } catch {
    text = String(value);
  }
  return (
    <pre className="overflow-auto rounded-md bg-slate-950 p-3 text-xs text-slate-300 max-h-48 font-mono">
      {text}
    </pre>
  );
}

interface SpanDetailProps {
  span: Span | null;
}

export function SpanDetail({ span }: SpanDetailProps) {
  if (!span) {
    return (
      <Card className="bg-slate-900 border-slate-800">
        <CardContent className="py-8 text-center text-sm text-slate-500">
          Select a span to view details
        </CardContent>
      </Card>
    );
  }

  const durMs = span.latency_ms ?? (
    span.ended_at
      ? new Date(span.ended_at).getTime() - new Date(span.started_at).getTime()
      : null
  );

  return (
    <Card className="bg-slate-900 border-slate-800">
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-medium text-slate-300 truncate">{span.name}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div>
          <Row
            label="Kind"
            value={
              <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium ${KIND_COLORS[span.kind] ?? ""}`}>
                {span.kind}
              </span>
            }
          />
          <Row label="Status" value={span.status} />
          {span.model && <Row label="Model" value={span.model} />}
          <Row label="Tokens" value={`${span.prompt_tokens + span.completion_tokens} (${span.prompt_tokens}↑ ${span.completion_tokens}↓)`} />
          <Row label="Cost" value={`$${span.cost_usd.toFixed(6)}`} />
          {durMs != null && <Row label="Duration" value={durMs >= 1000 ? `${(durMs / 1000).toFixed(2)}s` : `${Math.round(durMs)}ms`} />}
          <Row label="Started" value={new Date(span.started_at).toLocaleTimeString()} />
          {span.error_message && (
            <Row label="Error" value={<span className="text-red-400">{span.error_message}</span>} />
          )}
        </div>

        <div>
          <p className="text-xs font-medium text-slate-500 mb-1.5">Input</p>
          <JsonBlock value={span.input} />
        </div>
        <div>
          <p className="text-xs font-medium text-slate-500 mb-1.5">Output</p>
          <JsonBlock value={span.output} />
        </div>
      </CardContent>
    </Card>
  );
}
