"use client";

import { usePathname } from "next/navigation";

const pageTitles: Record<string, string> = {
  "/dashboard": "Dashboard",
  "/traces": "Traces",
  "/agents": "Agents",
  "/analytics": "Analytics",
};

export function Header() {
  const pathname = usePathname();
  const base = "/" + pathname.split("/")[1];
  const title = pageTitles[base] ?? "AgentFlow";

  return (
    <header className="flex h-14 items-center border-b border-slate-800 bg-slate-950 px-6">
      <h1 className="text-sm font-semibold text-slate-100">{title}</h1>
    </header>
  );
}
