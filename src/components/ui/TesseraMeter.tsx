"use client";

import { useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { useCart } from "@/components/cart/CartProvider";
import { useCatalog } from "@/components/catalog/CatalogProvider";
import { formatBRL } from "@/lib/catalog";

const SEGMENTS = 10;

/**
 * Medidor do pedido mínimo como barra de progresso de marketplace, dividida em 10 trechos
 * (cada um vale um décimo do mínimo). Fica verde quando o mínimo é batido.
 */
export function TesseraMeter({
  subtotal,
  size = "md",
  tone = "light",
  showLabel = true,
}: {
  subtotal: number;
  size?: "sm" | "md";
  tone?: "light" | "dark";
  showLabel?: boolean;
}) {
  const { store } = useCatalog();
  const min = store.wholesaleMinOrder;
  const met = subtotal >= min;
  const filled = met ? SEGMENTS : Math.floor((subtotal / min) * SEGMENTS);
  const missing = Math.max(0, min - subtotal);
  const dark = tone === "dark";
  const height = size === "sm" ? "h-1" : "h-1.5";
  const empty = dark ? "bg-white/20" : "bg-mk-line";
  const on = met ? (dark ? "bg-gold-300" : "bg-mk-deal") : dark ? "bg-cobalt-200" : "bg-cobalt-700";

  // Só anima o que o cliente acabou de somar; a carga do carrinho salvo ao abrir a página não conta.
  const { hydrated } = useCart();
  const [seen, setSeen] = useState({ filled, hydrated });
  const [step, setStep] = useState<{ from: number; reachedMin: boolean; n: number } | null>(null);
  if (seen.filled !== filled || seen.hydrated !== hydrated) {
    setSeen({ filled, hydrated });
    const grew = seen.hydrated && filled > seen.filled;
    setStep(grew ? { from: seen.filled, reachedMin: filled === SEGMENTS, n: (step?.n ?? 0) + 1 } : null);
  }

  return (
    <div>
      <div
        role="progressbar"
        aria-label="Pedido mínimo de atacado"
        aria-valuemin={0}
        aria-valuemax={min}
        aria-valuenow={Math.min(subtotal, min)}
        aria-valuetext={met ? "Pedido mínimo atingido" : `Faltam ${formatBRL(missing)}`}
        className="relative flex gap-[2px] overflow-hidden rounded-full"
      >
        {Array.from({ length: SEGMENTS }, (_, i) => {
          const fresh = step && i >= step.from && i < filled;
          return (
            <span
              key={fresh ? `${i}-${step.n}` : i}
              style={fresh ? { animationDelay: `${(i - step.from) * 40}ms` } : undefined}
              className={`${height} flex-1 transition-colors duration-300 ${i < filled ? on : empty} ${fresh ? "nv-set" : ""}`}
            />
          );
        })}
        {step?.reachedMin ? <span key={step.n} aria-hidden="true" className="nv-glint" /> : null}
      </div>
      {showLabel ? (
        <p className={`tabular-nums mt-2 text-[13px] leading-[18px] ${dark ? "text-cobalt-100" : "text-mk-soft"}`}>
          {met ? (
            <span className={`inline-flex items-center gap-1.5 font-semibold ${dark ? "text-gold-300" : "text-mk-deal"} ${step?.reachedMin ? "nv-rise" : ""}`}>
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              Pedido mínimo de {formatBRL(min)} atingido
            </span>
          ) : (
            <>
              Faltam <strong className={`font-semibold ${dark ? "text-white" : "text-mk-ink"}`}>{formatBRL(missing)}</strong> para o
              mínimo de atacado de {formatBRL(min)}
            </>
          )}
        </p>
      ) : null}
    </div>
  );
}
