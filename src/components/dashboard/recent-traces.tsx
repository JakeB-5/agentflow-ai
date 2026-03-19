"use client";

import { useRouter } from "next/navigation";
import { formatDistanceToNow } from "date-fns";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { TraceWithAgent } from "@/types/trace";

function StatusBadge({ status }: { status: string }) {
  const variants: Record<string, string> = {
    completed: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
    error: "bg-red-500/10 text-red-400 border-red-500/20",
    running: "bg-amber-500/10 text-amber-400 border-amber-500/20",
  };
  return (
    <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium ${variants[status] ?? ""}`}>
      {status}
    </span>
  );
}

interface RecentTracesProps {
  traces?: TraceWithAgent[];
  isLoading: boolean;
}

export function RecentTraces({ traces, isLoading }: RecentTracesProps) {
  const router = useRouter();

  return (
    <Card className="bg-slate-900 border-slate-800">
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-medium text-slate-300">Recent Traces</CardTitle>
      </CardHeader>
      <CardContent className="p-0">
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
              ? Array.from({ length: 5 }).map((_, i) => (
                  <TableRow key={i} className="border-slate-800">
                    {Array.from({ length: 7 }).map((_, j) => (
                      <TableCell key={j}>
                        <Skeleton className="h-4 w-full bg-slate-800" />
                      </TableCell>
                    ))}
                  </TableRow>
                ))
              : (traces ?? []).map((t) => (
                  <TableRow
                    key={t.id}
                    className="border-slate-800 cursor-pointer hover:bg-slate-800/50"
                    onClick={() => router.push(`/traces/${t.id}`)}
                  >
                    <TableCell className="text-xs font-medium text-slate-200 max-w-[140px] truncate">
                      {t.name}
                    </TableCell>
                    <TableCell className="text-xs text-slate-400">{t.agent_name ?? "—"}</TableCell>
                    <TableCell><StatusBadge status={t.status} /></TableCell>
                    <TableCell className="text-xs text-slate-400 text-right">
                      {t.total_tokens.toLocaleString()}
                    </TableCell>
                    <TableCell className="text-xs text-slate-400 text-right">
                      ${t.total_cost_usd.toFixed(4)}
                    </TableCell>
                    <TableCell className="text-xs text-slate-400 text-right">
                      {t.latency_ms != null ? `${t.latency_ms} ms` : "—"}
                    </TableCell>
                    <TableCell className="text-xs text-slate-500 text-right whitespace-nowrap">
                      {formatDistanceToNow(new Date(t.started_at), { addSuffix: true })}
                    </TableCell>
                  </TableRow>
                ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
