"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";

export function CopyValue({ value, label = "Copiar" }: { value: string; label?: string }) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Sem área de transferência, o valor continua visível para copiar manualmente.
    }
  }

  return (
    <div className="flex items-stretch gap-2">
      <code className="min-w-0 flex-1 overflow-x-auto whitespace-nowrap rounded-[10px] border border-mk-line bg-[#f7f9fe] px-3 py-2.5 font-mono text-[12px] text-mk-ink">
        {value}
      </code>
      <button
        type="button"
        onClick={() => void handleCopy()}
        className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-[10px] border border-mk-line bg-white px-3 text-[12px] font-semibold text-cobalt-700 transition-colors hover:bg-cobalt-50"
      >
        {copied ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <Copy className="h-3.5 w-3.5" aria-hidden="true" />}
        {copied ? "Copiado" : label}
      </button>
    </div>
  );
}
