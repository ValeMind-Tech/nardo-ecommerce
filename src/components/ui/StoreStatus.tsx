"use client";

import { useEffect, useState } from "react";
import { storeStatus, type StoreStatus as Status } from "@/lib/hours";
import { useCatalog } from "@/components/catalog/CatalogProvider";

/**
 * Estado real da loja física, calculado no horário de Aparecida e atualizado a cada minuto.
 * `chip` é a pílula do cabeçalho; `compact` deixa só "Aberta" ou "Fechada" para caber no celular.
 */
export function StoreStatus({
  tone = "dark",
  variant = "inline",
  compact = false,
}: {
  tone?: "dark" | "light";
  variant?: "inline" | "chip";
  compact?: boolean;
}) {
  const [status, setStatus] = useState<Status | null>(null);
  const { store, hours } = useCatalog();
  const hoursFallback = store.hoursShort;

  useEffect(() => {
    const tick = () => setStatus(storeStatus(new Date(), hours));
    tick();
    const id = window.setInterval(tick, 60_000);
    return () => window.clearInterval(id);
  }, [hours]);

  const dark = tone === "dark";

  if (variant === "chip") {
    const [headline, detail] = (status ? status.label : hoursFallback).split(" · ");
    const dot = !status ? "bg-cobalt-200/40" : status.open ? "bg-[#4ade80] ring-4 ring-[#4ade80]/20" : "bg-gold-300 ring-4 ring-gold-300/20";
    return (
      <span
        className="inline-flex h-8 items-center gap-2 whitespace-nowrap rounded-full bg-white/[0.08] pl-3 pr-3.5 text-[13px] ring-1 ring-inset ring-white/15"
        aria-live="polite"
      >
        <span aria-hidden="true" className={`h-2 w-2 shrink-0 rounded-full ${dot}`} />
        <span className="font-semibold text-white">{compact ? (status ? headline.split(" ")[0] : "Horário") : headline}</span>
        {detail && !compact ? (
          <>
            <span aria-hidden="true" className="h-3.5 w-px bg-white/25" />
            <span className="text-cobalt-100">{detail}</span>
          </>
        ) : null}
      </span>
    );
  }

  const dot = !status ? "bg-transparent" : status.open ? (dark ? "bg-white" : "bg-mk-deal") : dark ? "bg-cobalt-200/50" : "bg-mk-soft/50";
  const text = dark ? "text-cobalt-100" : status?.open ? "text-mk-deal" : "text-mk-soft";

  return (
    <span className={`inline-flex items-center gap-2 ${text}`} aria-live="polite">
      <span aria-hidden="true" className={`h-2 w-2 shrink-0 rounded-full ${dot}`} />
      <span>{status ? status.label : hoursFallback}</span>
    </span>
  );
}
