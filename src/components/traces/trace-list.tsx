"use client";

import { useRouter } from "next/navigation";
import { formatDistanceToNow } from "date-fns";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { TraceWithAgent } from "@/types/trace";
import type { PaginationMeta } from "@/types/api";
import type { TraceFilters } from "@/hooks/use-traces";

function StatusBadge({ status }: { status: string }) {
  const cls: Record<string, string> = {
    completed: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
    error: "bg-red-500/10 text-red-400 border-red-500/20",
    running: "bg-amber-500/10 text-amber-400 border-amber-500/20",
  };
  return (
    <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium ${cls[status] ?? ""}`}>
      {status}
    </span>
  );
}

interface TraceListProps {
  traces?: TraceWithAgent[];
  pagination?: PaginationMeta;
  isLoading: boolean;
  filters: TraceFilters;
  onFiltersChange: (f: TraceFilters) => void;
}

export function TraceList({ traces, pagination, isLoading, filters, onFiltersChange }: TraceListProps) {
  const router = useRouter();
  const page = filters.page ?? 1;

  return (
    <div className="space-y-3">
      <div className="rounded-md border border-slate-800 bg-slate-900">
        <Table>
          <TableHeader>
            <TableRow className="border-slate-800 hover:bg-transparent">
              <TableHead className="text-slate-500 text-xs">Name</TableHead>
              <TableHead className="text-slate-500 text-xs">Agent</TableHead>
              <TableHead className="text-slate-500 text-xs">Status</TableHead>
              <TableHead className="text-slate-500 text-xs text-right">Tokens</TableHead>
              <TableHead className="text-slate-500 text-xs text-right">Cost</TableHead>
              <TableHead className="text-slate-500 text-xs text-right">Latency</TableHead>
              <TableHead className="text-slate-500 text-xs text-right">Time</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading
              ? Array.from({ length: 10 }).map((_, i) => (
                  <TableRow key={i} className="border-slate-800">
                    {Array.from({ length: 7 }).map((_, j) => (
                      <TableCell key={j}><Skeleton className="h-4 w-full bg-slate-800" /></TableCell>
                    ))}
                  </TableRow>
                ))
              : (traces ?? []).length === 0
              ? (
                  <TableRow className="border-slate-800">
                    <TableCell colSpan={7} className="text-center text-slate-500 py-8 text-sm">
                      No traces found
                    </TableCell>
                  </TableRow>
                )
              : (traces ?? []).map((t) => (
                  <TableRow
                    key={t.id}
                    className="border-slate-800 cursor-pointer hover:bg-slate-800/50"
                    onClick={() => router.push(`/traces/${t.id}`)}
                  >
                    <TableCell className="text-xs font-medium text-slate-200 max-w-[180px] truncate">{t.name}</TableCell>
                    <TableCell className="text-xs text-slate-400">{t.agent_name ?? "—"}</TableCell>
                    <TableCell><StatusBadge status={t.status} /></TableCell>
                    <TableCell className="text-xs text-slate-400 text-right">{t.total_tokens.toLocaleString()}</TableCell>
                    <TableCell className="text-xs text-slate-400 text-right">${t.total_cost_usd.toFixed(4)}</TableCell>
                    <TableCell className="text-xs text-slate-400 text-right">{t.latency_ms != null ? `${t.latency_ms} ms` : "—"}</TableCell>
                    <TableCell className="text-xs text-slate-500 text-right whitespace-nowrap">
                      {formatDistanceToNow(new Date(t.started_at), { addSuffix: true })}
                    </TableCell>
                  </TableRow>
                ))}
          </TableBody>
        </Table>
      </div>

      {pagination && pagination.total_pages > 1 && (
        <div className="flex items-center justify-between text-xs text-slate-500">
          <span>
            Page {page} of {pagination.total_pages} ({pagination.total} total)
          </span>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={page <= 1}
              onClick={() => onFiltersChange({ ...filters, page: page - 1 })}
              className="bg-slate-900 border-slate-700 text-slate-300 hover:bg-slate-800"
            >
              Previous
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={page >= pagination.total_pages}
              onClick={() => onFiltersChange({ ...filters, page: page + 1 })}
              className="bg-slate-900 border-slate-700 text-slate-300 hover:bg-slate-800"
            >
              Next
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
