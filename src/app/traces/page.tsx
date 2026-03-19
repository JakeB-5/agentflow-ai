"use client";

import { useState } from "react";
import { useTraces, type TraceFilters } from "@/hooks/use-traces";
import { useAgents } from "@/hooks/use-agents";
import { TraceFiltersBar } from "@/components/traces/trace-filters";
import { TraceList } from "@/components/traces/trace-list";

export default function TracesPage() {
  const [filters, setFilters] = useState<TraceFilters>({ page: 1, limit: 20 });
  const { data: traces, isLoading } = useTraces(filters);
  const { data: agents } = useAgents();

  return (
    <div className="space-y-4">
      <TraceFiltersBar
        filters={filters}
        agents={agents?.data ?? []}
        onChange={setFilters}
      />
      <TraceList
        traces={traces?.data}
        pagination={traces?.pagination}
        isLoading={isLoading}
        filters={filters}
        onFiltersChange={setFilters}
      />
    </div>
  );
}
