"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { subDays, formatISO } from "date-fns";

const PRESETS = [
  { label: "7d", days: 7 },
  { label: "30d", days: 30 },
  { label: "90d", days: 90 },
];

interface DateRangePickerProps {
  from: string;
  to: string;
  onChange: (from: string, to: string) => void;
}

export function DateRangePicker({ from, to, onChange }: DateRangePickerProps) {
  const today = formatISO(new Date(), { representation: "date" });

  return (
    <div className="flex flex-wrap items-center gap-2">
      {PRESETS.map((p) => {
        const presetFrom = formatISO(subDays(new Date(), p.days), { representation: "date" });
        const active = from === presetFrom && to === today;
        return (
          <Button
            key={p.label}
            variant={active ? "default" : "outline"}
            size="sm"
            onClick={() => onChange(presetFrom, today)}
            className={
              active
                ? "bg-blue-500 text-white hover:bg-blue-600 border-0"
                : "bg-slate-900 border-slate-700 text-slate-300 hover:bg-slate-800"
            }
          >
            {p.label}
          </Button>
        );
      })}
      <Input
        type="date"
        value={from}
        onChange={(e) => onChange(e.target.value, to)}
        className="w-36 bg-slate-900 border-slate-700 text-slate-200 text-sm"
      />
      <span className="text-slate-500 text-sm">to</span>
      <Input
        type="date"
        value={to}
        onChange={(e) => onChange(from, e.target.value)}
        className="w-36 bg-slate-900 border-slate-700 text-slate-200 text-sm"
      />
    </div>
  );
}
