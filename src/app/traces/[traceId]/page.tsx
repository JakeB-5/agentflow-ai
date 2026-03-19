"use client";

import { useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useTrace } from "@/hooks/use-traces";
import { TraceWaterfall } from "@/components/traces/trace-waterfall";
import { SpanDetail } from "@/components/traces/span-detail";
import type { Span } from "@/types/trace";

export default function TraceDetailPage() {
  const { traceId } = useParams<{ traceId: string }>();
  const router = useRouter();
  const { data: trace, isLoading } = useTrace(traceId);
  const [selectedSpan, setSelectedSpan] = useState<Span | null>(null);

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => router.back()}
          className="text-slate-400 hover:text-slate-100"
        >
          <ArrowLeft className="h-4 w-4 mr-1" />
          Back
        </Button>
        {isLoading ? (
          <Skeleton className="h-5 w-48 bg-slate-800" />
        ) : (
          <div className="flex items-center gap-3">
            <h2 className="text-sm font-semibold text-slate-100">{trace?.name}</h2>
            {trace && (
              <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium ${
                trace.status === "completed"
                  ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20"
                  : trace.status === "error"
                  ? "bg-red-500/10 text-red-400 border-red-500/20"
                  : "bg-amber-500/10 text-amber-400 border-amber-500/20"
              }`}>
                {trace.status}
              </span>
            )}
          </div>
        )}
      </div>

      {isLoading ? (
        <div className="space-y-2">
          <Skeleton className="h-64 w-full bg-slate-800" />
        </div>
      ) : trace ? (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <div className="lg:col-span-2">
            <TraceWaterfall
              spans={trace.spans}
              selectedSpanId={selectedSpan?.id}
              onSelectSpan={setSelectedSpan}
            />
          </div>
          <div>
            <SpanDetail span={selectedSpan} />
          </div>
        </div>
      ) : (
        <div className="text-center text-slate-500 py-16">Trace not found</div>
      )}
    </div>
  );
}
