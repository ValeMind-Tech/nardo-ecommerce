"use client";

import { useActionState, useState } from "react";
import { Sparkles } from "lucide-react";
import { storefrontAction, type ActionState } from "@/app/admin/actions";
import { FormMessage, SubmitButton, hintClass, labelClass, inputClass, keepTypedValues } from "@/components/admin/FormParts";
import type { Product } from "@/lib/catalog-types";
import { formatBRL } from "@/lib/catalog";

export function StorefrontForm({ products, dealProductId }: { products: Product[]; dealProductId?: string }) {
  const [state, action] = useActionState<ActionState, FormData>(storefrontAction, null);
  const [mode, setMode] = useState<"auto" | "fixa">(dealProductId ? "fixa" : "auto");
  const [selected, setSelected] = useState(dealProductId ?? "");
  const preview = products.find((product) => product.id === selected && product.inStock);

  return (
    <form action={action} ref={keepTypedValues} className="rounded-[18px] border border-mk-line bg-white p-5">
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-gold-300/25 text-gold-800">
          <Sparkles className="h-5 w-5" aria-hidden="true" />
        </span>
        <div>
          <h2 className="font-display text-[18px] font-bold text-mk-ink">Oferta do dia</h2>
          <p className="mt-0.5 text-[13px] leading-5 text-mk-soft">
            É o primeiro bloco da home. Pode seguir o maior desconto ou ficar fixa em um produto.
          </p>
        </div>
      </div>

      <div className="mt-4 grid gap-2 sm:grid-cols-2">
        <label
          className={`flex cursor-pointer items-start gap-3 rounded-[12px] border p-3 transition-colors ${
            mode === "auto" ? "border-cobalt-700 bg-cobalt-50" : "border-mk-line bg-white hover:bg-[#f9fbff]"
          }`}
        >
          <input
            type="radio"
            name="mode"
            value="auto"
            checked={mode === "auto"}
            onChange={() => setMode("auto")}
            className="mt-1 h-4 w-4 accent-cobalt-700"
          />
          <span>
            <span className="block text-[14px] font-semibold text-mk-ink">Automática</span>
            <span className="block text-[12px] leading-4 text-mk-soft">O maior desconto sobre o preço de varejo.</span>
          </span>
        </label>
        <label
          className={`flex cursor-pointer items-start gap-3 rounded-[12px] border p-3 transition-colors ${
            mode === "fixa" ? "border-cobalt-700 bg-cobalt-50" : "border-mk-line bg-white hover:bg-[#f9fbff]"
          }`}
        >
          <input
            type="radio"
            name="mode"
            value="fixa"
            checked={mode === "fixa"}
            onChange={() => setMode("fixa")}
            className="mt-1 h-4 w-4 accent-cobalt-700"
          />
          <span>
            <span className="block text-[14px] font-semibold text-mk-ink">Produto fixo</span>
            <span className="block text-[12px] leading-4 text-mk-soft">Escolha quem aparece na vitrine hoje.</span>
          </span>
        </label>
      </div>

      {mode === "fixa" ? (
        <div className="mt-4">
          <label className={labelClass} htmlFor="dealProductId">
            Produto em destaque
          </label>
          <select
            id="dealProductId"
            name="dealProductId"
            value={selected}
            onChange={(event) => setSelected(event.target.value)}
            className={inputClass}
          >
            <option value="">Escolha um produto…</option>
            {products.map((product) => (
              <option key={product.id} value={product.id}>
                {product.name}
                {product.inStock ? "" : " (sob consulta)"}
              </option>
            ))}
          </select>
          <p className={hintClass}>Produtos sob consulta continuam fora da vitrine até voltarem ao estoque.</p>
        </div>
      ) : (
        <input type="hidden" name="dealProductId" value="" />
      )}

      {mode === "fixa" && preview ? (
        <div className="mt-4 flex items-center gap-3 rounded-[12px] bg-[#f7f9fe] p-3">
          <div className="h-14 w-14 shrink-0 overflow-hidden rounded-[10px] border border-mk-line bg-white">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={preview.image} alt="" className="h-full w-full object-cover" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-[14px] font-semibold text-mk-ink">{preview.name}</p>
            <p className="text-[12px] text-mk-soft">
              {formatBRL(preview.price)}
              {preview.compareAtPrice ? ` · varejo ${formatBRL(preview.compareAtPrice)}` : " · sem preço de varejo"}
            </p>
          </div>
        </div>
      ) : null}

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <SubmitButton>Salvar vitrine</SubmitButton>
        <FormMessage state={state} />
      </div>
    </form>
  );
}
