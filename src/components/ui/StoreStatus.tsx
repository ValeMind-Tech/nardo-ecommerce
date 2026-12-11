"use client";

import { useEffect, useState } from "react";
import { storeStatus, type StoreStatus as Status } from "@/lib/hours";

/** Estado real da loja física, calculado no horário de Aparecida e atualizado a cada minuto. */
export function StoreStatus({ tone = "dark" }: { tone?: "dark" | "light" }) {
  const [status, setStatus] = useState<Status | null>(null);

  useEffect(() => {
    const tick = () => setStatus(storeStatus(new Date()));
    tick();
    const id = window.setInterval(tick, 60_000);
    return () => window.clearInterval(id);
  }, []);

  const dark = tone === "dark";
  const dot = !status ? "bg-transparent" : status.open ? (dark ? "bg-white" : "bg-mk-deal") : dark ? "bg-cobalt-200/50" : "bg-mk-soft/50";
  const text = dark ? "text-cobalt-100" : status?.open ? "text-mk-deal" : "text-mk-soft";

  return (
    <span className={`inline-flex items-center gap-2 ${text}`} aria-live="polite">
      <span aria-hidden="true" className={`h-2 w-2 shrink-0 rounded-full ${dot}`} />
      <span>{status ? status.label : "Seg a sáb 8h às 17h · dom 8h às 14h"}</span>
    </span>
  );
}
