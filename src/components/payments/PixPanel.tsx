"use client";

import { useState } from "react";
import { Check, Copy, ExternalLink } from "lucide-react";
import { formatBRL } from "@/lib/catalog";

export function PixPanel({
  qrCode,
  qrCodeBase64,
  ticketUrl,
  amount,
}: {
  qrCode?: string;
  qrCodeBase64?: string;
  ticketUrl?: string;
  amount: number;
}) {
  const [copied, setCopied] = useState(false);
  const imageSrc = qrCodeBase64
    ? qrCodeBase64.startsWith("data:")
      ? qrCodeBase64
      : `data:image/png;base64,${qrCodeBase64}`
    : null;

  async function handleCopy() {
    if (!qrCode) return;
    try {
      await navigator.clipboard.writeText(qrCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // Sem área de transferência, o cliente seleciona o código no campo.
    }
  }

  return (
    <div className="mt-4 grid gap-4 sm:grid-cols-[220px_minmax(0,1fr)] sm:items-start">
      {imageSrc ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={imageSrc}
          alt="QR Code para pagar com Pix"
          width={220}
          height={220}
          className="mx-auto h-[220px] w-[220px] rounded-[12px] border border-mk-line bg-white p-2"
        />
      ) : null}

      <div className="min-w-0">
        <p className="text-[14px] leading-5 text-mk-ink">
          Abra o app do seu banco, escolha <strong>Pix</strong> e escaneie o QR Code ou use o código copia e cola.
        </p>
        <p className="mt-2 flex items-baseline gap-1.5 text-[14px] text-mk-soft">
          Valor: <strong className="text-[20px] font-semibold tabular-nums text-mk-ink">{formatBRL(amount)}</strong>
        </p>

        {qrCode ? (
          <>
            <label htmlFor="pix-code" className="mt-3 block text-[13px] font-semibold text-mk-ink">
              Pix copia e cola
            </label>
            <textarea
              id="pix-code"
              readOnly
              value={qrCode}
              rows={3}
              onFocus={(event) => event.currentTarget.select()}
              className="mt-1 w-full resize-none break-all rounded-[4px] border border-mk-line bg-mk-ground/50 p-2.5 font-mono text-[11px] leading-4 text-mk-ink focus:border-cobalt-700 focus:outline-none"
            />
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void handleCopy()}
                className="inline-flex h-11 items-center gap-2 rounded-[4px] bg-mk-action-tint px-4 text-[14px] font-semibold text-cobalt-700 transition-colors hover:bg-cobalt-100"
              >
                {copied ? <Check className="h-4 w-4" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
                {copied ? "Código copiado" : "Copiar código Pix"}
              </button>
              {ticketUrl ? (
                <a
                  href={ticketUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-11 items-center gap-1.5 px-2 text-[14px] font-semibold text-cobalt-700 hover:underline"
                >
                  Abrir no Mercado Pago
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              ) : null}
            </div>
          </>
        ) : null}

        <ul className="mt-3 list-disc space-y-0.5 pl-4 text-[12px] leading-4 text-mk-soft">
          <li>O código é de uso único e vale para este pedido.</li>
          <li>Assim que o banco confirmar, o status muda nesta página automaticamente.</li>
        </ul>
      </div>
    </div>
  );
}
