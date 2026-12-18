"use client";

import { useEffect, useId, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { describeMercadoPagoDetail } from "@/lib/payments/status";

const SDK_SRC = "https://sdk.mercadopago.com/js/v2";

interface BrickController {
  unmount?: () => void;
}

interface MercadoPagoInstance {
  bricks: () => {
    create: (brick: string, target: string, settings: unknown) => Promise<BrickController>;
  };
}

declare global {
  interface Window {
    MercadoPago?: new (publicKey: string, options?: { locale?: string }) => MercadoPagoInstance;
  }
}

interface BrickCardData {
  token?: string;
  issuer_id?: string | number | null;
  payment_method_id?: string;
  installments?: number | string;
  processing_mode?: string | null;
  payment_method_option_id?: string | null;
  payer?: {
    email?: string;
    identification?: { type?: string; number?: string };
  };
}

interface BrickCallbackPayload {
  formData?: BrickCardData;
  selectedPaymentMethod?: string;
}

interface BrickError {
  type?: string;
  message?: string;
  cause?: string;
}

function loadMercadoPagoSdk(): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();
  if (window.MercadoPago) return Promise.resolve();
  const existing = document.querySelector<HTMLScriptElement>(`script[src="${SDK_SRC}"]`);
  if (existing) {
    return new Promise((resolve, reject) => {
      if (window.MercadoPago) {
        resolve();
        return;
      }
      existing.addEventListener("load", () => resolve(), { once: true });
      existing.addEventListener("error", () => reject(new Error("Falha ao carregar o SDK do Mercado Pago.")), { once: true });
    });
  }
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = SDK_SRC;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("Falha ao carregar o SDK do Mercado Pago."));
    document.head.appendChild(script);
  });
}

const RESULT_STYLE = {
  success: "border-mk-deal/40 bg-mk-deal/[0.08] text-mk-deal",
  error: "border-brick-600/30 bg-brick-50 text-brick-600",
  info: "border-cobalt-200 bg-cobalt-50 text-cobalt-700",
} as const;

/**
 * Formulário de cartão do Mercado Pago (Card Payment Brick, Checkout Transparente).
 * O cartão é tokenizado no navegador pelo SDK oficial; o token vai para /api/payments/mercadopago/process,
 * que cria o pagamento com o valor recalculado no servidor.
 */
export function CardPaymentBrick({
  orderId,
  token,
  amount,
  publicKey,
  payerEmail,
}: {
  orderId: string;
  token: string;
  amount: number;
  publicKey: string;
  payerEmail?: string;
}) {
  const router = useRouter();
  const rawId = useId();
  const containerId = `mp-card-${rawId.replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const [loading, setLoading] = useState(true);
  const [setupError, setSetupError] = useState("");
  const [result, setResult] = useState<{ tone: keyof typeof RESULT_STYLE; message: string } | null>(null);
  const [waiting, setWaiting] = useState(false);
  const [waitingTone, setWaitingTone] = useState<keyof typeof RESULT_STYLE>("info");
  const [waitingMessage, setWaitingMessage] = useState("");

  useEffect(() => {
    let cancelled = false;
    let ready = false;
    let timedOut = false;
    let controller: BrickController | null = null;
    // Se o SDK ou o Brick não carregar (rede bloqueada, chave inválida), avisa em vez de girar para sempre.
    const timer = window.setTimeout(() => {
      if (cancelled || ready) return;
      timedOut = true;
      setLoading(false);
      setSetupError("Não foi possível carregar o formulário de cartão. Recarregue a página ou escolha outra forma de pagamento.");
    }, 25000);

    async function setup() {
      try {
        await loadMercadoPagoSdk();
        if (cancelled) return;
        const MercadoPago = window.MercadoPago;
        if (!MercadoPago) throw new Error("SDK do Mercado Pago indisponível.");
        const mp = new MercadoPago(publicKey, { locale: "pt-BR" });

        controller = await mp.bricks().create("cardPayment", containerId, {
          initialization: {
            amount: Math.round(amount * 100) / 100,
            ...(payerEmail ? { payer: { email: payerEmail } } : {}),
          },
          customization: {
            visual: {
              style: {
                theme: "default",
                customVariables: {
                  baseColor: "#1f4fd1",
                  borderRadiusMedium: "8px",
                  borderRadiusLarge: "12px",
                  fontSizeMedium: "16px",
                },
              },
              texts: {
                formTitle: "Pague com cartão",
                formSubmit: "Pagar agora",
              },
            },
          },
          callbacks: {
            onReady: () => {
              ready = true;
              window.clearTimeout(timer);
              if (!cancelled) setLoading(false);
            },
            onError: (brickError: BrickError) => {
              if (cancelled) return;
              if (brickError?.type === "critical") {
                window.clearTimeout(timer);
                setLoading(false);
                setSetupError("Não foi possível carregar o formulário de cartão. Recarregue a página ou escolha outra forma de pagamento.");
              }
            },
            onSubmit: async (callbackPayload: BrickCallbackPayload) => {
              const cardData = callbackPayload?.formData ?? (callbackPayload as unknown as BrickCardData);
              setResult(null);
              try {
                const response = await fetch("/api/payments/mercadopago/process", {
                  method: "POST",
                  headers: { "content-type": "application/json" },
                  body: JSON.stringify({ orderId, token, card: cardData }),
                });
                const data = await response.json().catch(() => null);
                if (!response.ok || !data?.ok) {
                  setResult({
                    tone: "error",
                    message: data?.error || "Não foi possível processar o pagamento agora. Tente novamente.",
                  });
                  return;
                }
                const status = data.paymentStatus as string | null;
                if (status === "recusado") {
                  const reason = describeMercadoPagoDetail(data.paymentDetail);
                  setResult({
                    tone: "error",
                    message: reason ? `Pagamento recusado: ${reason.toLowerCase()}. Tente novamente ou use outro cartão.` : data.message,
                  });
                  return;
                }
                if (status === "pago") {
                  setWaitingTone("success");
                  setWaiting(true);
                  setWaitingMessage("Pagamento aprovado! Atualizando o pedido…");
                  setResult({ tone: "success", message: "Pagamento aprovado!" });
                  router.refresh();
                  return;
                }
                // Pendente / em análise: esconde o formulário para evitar pagamento em duplicidade e acompanha o status.
                const note = describeMercadoPagoDetail(data.paymentDetail);
                controller?.unmount?.();
                controller = null;
                setWaitingTone("info");
                setWaiting(true);
                setWaitingMessage(note || data.message || "Pagamento em processamento. A confirmação aparece aqui automaticamente.");
                setResult({ tone: "info", message: note || data.message || "Pagamento em processamento." });
                router.refresh();
              } catch {
                setResult({
                  tone: "error",
                  message: "Sem conexão com a loja para processar o pagamento. Verifique sua internet e tente novamente.",
                });
              }
            },
          },
        });
        if (cancelled || timedOut) {
          controller?.unmount?.();
          controller = null;
          return;
        }
      } catch {
        window.clearTimeout(timer);
        if (!cancelled) {
          setLoading(false);
          setSetupError("Não foi possível carregar o formulário de cartão. Recarregue a página ou escolha outra forma de pagamento.");
        }
      }
    }

    void setup();
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      if (controller) {
        controller.unmount?.();
        controller = null;
      }
    };
  }, [amount, containerId, orderId, payerEmail, publicKey, router, token]);

  return (
    <div className="mt-3">
      {waiting ? (
        <p className={`rounded-[4px] border-l-4 px-3 py-3 text-[14px] font-semibold ${RESULT_STYLE[waitingTone]}`} role="status">
          {waitingMessage}
        </p>
      ) : (
        <>
          {loading ? (
            <p className="mb-2 flex items-center gap-2 text-[13px] text-mk-soft">
              <Loader2 className="h-4 w-4 animate-spin text-cobalt-700" aria-hidden="true" />
              Carregando formulário seguro do Mercado Pago…
            </p>
          ) : null}
          {setupError ? (
            <p role="alert" className="mb-3 rounded-[4px] border-l-4 border-brick-600 bg-brick-50 px-3 py-2.5 text-[14px] font-semibold text-brick-600">
              {setupError}
            </p>
          ) : null}
          {result ? (
            <p
              role={result.tone === "error" ? "alert" : "status"}
              className={`mb-3 rounded-[4px] border-l-4 px-3 py-2.5 text-[14px] font-semibold ${RESULT_STYLE[result.tone]}`}
            >
              {result.message}
            </p>
          ) : null}
          <div id={containerId} className="min-h-[120px]" />
        </>
      )}
    </div>
  );
}
