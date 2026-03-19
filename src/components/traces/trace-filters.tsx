"use client";

import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { AgentWithStats } from "@/types/agent";
import type { TraceFilters } from "@/hooks/use-traces";

interface TraceFiltersProps {
  filters: TraceFilters;
  agents: AgentWithStats[];
  onChange: (filters: TraceFilters) => void;
}

export function TraceFiltersBar({ filters, agents, onChange }: TraceFiltersProps) {
  return (
    <div className="flex flex-wrap gap-3">
      <Select
        value={filters.status ?? "all"}
        onValueChange={(v) => { const s = v === "all" ? undefined : v; onChange({ ...filters, status: s as string | undefined, page: 1 }); }}
      >
        <SelectTrigger className="w-36 bg-slate-900 border-slate-700 text-slate-200 text-sm">
          <SelectValue placeholder="Status" />
        </SelectTrigger>
        <SelectContent className="bg-slate-900 border-slate-700">
          <SelectItem value="all">All Status</SelectItem>
          <SelectItem value="completed">Completed</SelectItem>
          <SelectItem value="error">Error</SelectItem>
          <SelectItem value="running">Running</SelectItem>
        </SelectContent>
      </Select>

      <Select
        value={filters.agent_id ?? "all"}
        onValueChange={(v) => { const id = v === "all" ? undefined : v; onChange({ ...filters, agent_id: id as string | undefined, page: 1 }); }}
      >
        <SelectTrigger className="w-44 bg-slate-900 border-slate-700 text-slate-200 text-sm">
          <SelectValue placeholder="Agent" />
        </SelectTrigger>
        <SelectContent className="bg-slate-900 border-slate-700">
          <SelectItem value="all">All Agents</SelectItem>
          {agents.map((a) => (
            <SelectItem key={a.id} value={a.id}>{a.name}</SelectItem>
          ))}
        </SelectContent>
      </Select>

      <Input
        type="date"
        value={filters.from ?? ""}
        onChange={(e) => onChange({ ...filters, from: e.target.value || undefined, page: 1 })}
        className="w-36 bg-slate-900 border-slate-700 text-slate-200 text-sm"
        placeholder="From"
      />
      <Input
        type="date"
        value={filters.to ?? ""}
        onChange={(e) => onChange({ ...filters, to: e.target.value || undefined, page: 1 })}
        className="w-36 bg-slate-900 border-slate-700 text-slate-200 text-sm"
        placeholder="To"
      />
      <Input
        value={filters.search ?? ""}
        onChange={(e) => onChange({ ...filters, search: e.target.value || undefined, page: 1 })}
        placeholder="Search traces..."
        className="w-48 bg-slate-900 border-slate-700 text-slate-200 text-sm placeholder:text-slate-500"
      />
    </div>
  );
}
