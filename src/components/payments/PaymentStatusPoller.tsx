"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, RefreshCw } from "lucide-react";

const POLL_INTERVAL_MS = 5000;
const MAX_POLL_TIME_MS = 10 * 60 * 1000;

/** Acompanha o status do pedido enquanto o pagamento está pendente e atualiza a página quando muda. */
export function PaymentStatusPoller({
  orderId,
  token,
  initialStatus,
}: {
  orderId: string;
  token: string;
  initialStatus: string | null;
}) {
  const router = useRouter();
  const lastStatus = useRef<string | null>(initialStatus);
  const [checking, setChecking] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    lastStatus.current = initialStatus;
  }, [initialStatus]);

  const check = useCallback(
    async (manual: boolean) => {
      if (manual) {
        setChecking(true);
        setMessage("");
      }
      try {
        const response = await fetch(
          `/api/orders/${encodeURIComponent(orderId)}?token=${encodeURIComponent(token)}`,
          { cache: "no-store" },
        );
        const data = await response.json().catch(() => null);
        if (!response.ok || !data?.ok) {
          if (manual) setMessage("Não foi possível atualizar agora. Tente novamente em instantes.");
          return;
        }
        const current = (data.paymentStatus as string | null) ?? null;
        if (current !== lastStatus.current) {
          lastStatus.current = current;
          router.refresh();
          return;
        }
        if (manual) {
          setMessage("O pagamento ainda não foi confirmado pelo Mercado Pago. Assim que confirmar, o status muda aqui.");
        }
      } catch {
        if (manual) setMessage("Sem conexão para atualizar o status agora.");
      } finally {
        if (manual) setChecking(false);
      }
    },
    [orderId, token, router],
  );

  useEffect(() => {
    const startedAt = Date.now();
    const timer = window.setInterval(() => {
      if (Date.now() - startedAt > MAX_POLL_TIME_MS) {
        window.clearInterval(timer);
        return;
      }
      if (document.visibilityState === "hidden") return;
      void check(false);
    }, POLL_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [check]);

  return (
    <div className="mt-4 border-t border-mk-line pt-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="flex items-center gap-2 text-[13px] text-mk-soft" aria-live="polite">
          <Loader2 className="h-4 w-4 animate-spin text-cobalt-700" aria-hidden="true" />
          Verificando o pagamento automaticamente…
        </p>
        <button
          type="button"
          onClick={() => void check(true)}
          disabled={checking}
          className="inline-flex min-h-10 items-center gap-1.5 rounded-[4px] border border-cobalt-700 px-3 text-[13px] font-semibold text-cobalt-700 transition-colors hover:bg-mk-action-tint disabled:cursor-wait disabled:opacity-60"
        >
          <RefreshCw className={checking ? "h-3.5 w-3.5 animate-spin" : "h-3.5 w-3.5"} aria-hidden="true" />
          {checking ? "Atualizando..." : "Já paguei, atualizar"}
        </button>
      </div>
      {message ? (
        <p role="status" className="mt-2 text-[13px] text-mk-soft">
          {message}
        </p>
      ) : null}
    </div>
  );
}
