import { CheckCircle2 } from "lucide-react";
import { STORE } from "@/data/store";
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
  const min = STORE.wholesaleMinOrder;
  const met = subtotal >= min;
  const filled = met ? SEGMENTS : Math.floor((subtotal / min) * SEGMENTS);
  const missing = Math.max(0, min - subtotal);
  const dark = tone === "dark";
  const height = size === "sm" ? "h-1" : "h-1.5";
  const empty = dark ? "bg-white/20" : "bg-mk-line";
  const on = met ? (dark ? "bg-gold-300" : "bg-mk-deal") : dark ? "bg-cobalt-200" : "bg-cobalt-700";

  return (
    <div>
      <div
        role="progressbar"
        aria-label="Pedido mínimo de atacado"
        aria-valuemin={0}
        aria-valuemax={min}
        aria-valuenow={Math.min(subtotal, min)}
        aria-valuetext={met ? "Pedido mínimo atingido" : `Faltam ${formatBRL(missing)}`}
        className="flex gap-[2px] overflow-hidden rounded-full"
      >
        {Array.from({ length: SEGMENTS }, (_, i) => (
          <span key={i} className={`${height} flex-1 transition-colors duration-300 ${i < filled ? on : empty}`} />
        ))}
      </div>
      {showLabel ? (
        <p className={`tabular-nums mt-2 text-[13px] leading-[18px] ${dark ? "text-cobalt-100" : "text-mk-soft"}`}>
          {met ? (
            <span className={`inline-flex items-center gap-1.5 font-semibold ${dark ? "text-gold-300" : "text-mk-deal"}`}>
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
