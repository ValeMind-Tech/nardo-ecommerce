"use client";

import { useActionState } from "react";
import Link from "next/link";
import { promoAction, type ActionState } from "@/app/admin/actions";
import { FormMessage, SubmitButton, hintClass, inputClass, labelClass, keepTypedValues } from "@/components/admin/FormParts";
import type { Promo } from "@/lib/catalog-types";

export function PromoForm({ promo, active = true }: { promo?: Promo; active?: boolean }) {
  const [state, action] = useActionState<ActionState, FormData>(promoAction, null);

  return (
    <form action={action} ref={keepTypedValues} className="mt-4 grid gap-4 sm:grid-cols-2">
      {promo ? <input type="hidden" name="originalCode" value={promo.code} /> : null}
      <div>
        <label className={labelClass} htmlFor="code">
          Código do cupom
        </label>
        <input
          id="code"
          name="code"
          required
          defaultValue={promo?.code}
          placeholder="BEMVINDO5"
          className={`${inputClass} uppercase`}
        />
        <p className={hintClass}>O cliente digita este código no checkout.</p>
      </div>
      <div>
        <label className={labelClass} htmlFor="label">
          Descrição para o cliente
        </label>
        <input
          id="label"
          name="label"
          required
          defaultValue={promo?.label}
          placeholder="5% de desconto na primeira compra"
          className={inputClass}
        />
      </div>
      <div>
        <label className={labelClass} htmlFor="kind">
          Tipo de desconto
        </label>
        <select id="kind" name="kind" defaultValue={promo?.kind ?? "percent"} className={inputClass}>
          <option value="percent">Porcentagem</option>
          <option value="fixed">Valor fixo em reais</option>
        </select>
      </div>
      <div>
        <label className={labelClass} htmlFor="value">
          Valor do desconto
        </label>
        <input
          id="value"
          name="value"
          required
          inputMode="decimal"
          defaultValue={
            promo ? (promo.kind === "percent" ? String(promo.percent) : promo.amount.toFixed(2).replace(".", ",")) : ""
          }
          placeholder="5"
          className={inputClass}
        />
        <p className={hintClass}>Use 5 para 5% ou 20 para R$ 20.</p>
      </div>
      <div>
        <label className={labelClass} htmlFor="minSubtotal">
          Pedido mínimo (R$)
        </label>
        <input
          id="minSubtotal"
          name="minSubtotal"
          inputMode="decimal"
          defaultValue={promo?.minSubtotal?.toFixed(2).replace(".", ",") ?? ""}
          placeholder="Sem mínimo"
          className={inputClass}
        />
      </div>
      <label className="flex min-h-11 items-center gap-3 self-end rounded-[12px] bg-[#f7f9fe] px-3 text-[14px] font-medium text-mk-ink">
        <input type="checkbox" name="active" defaultChecked={active} className="h-4 w-4 accent-cobalt-700" />
        Cupom ativo
      </label>
      <div className="sm:col-span-2">
        <FormMessage state={state} />
      </div>
      <div className="flex items-center gap-3 sm:col-span-2">
        <SubmitButton>{promo ? "Salvar cupom" : "Criar cupom"}</SubmitButton>
        {promo ? (
          <Link href="/admin/cupons" className="text-[13px] font-semibold text-mk-soft hover:text-mk-ink">
            Cancelar edição
          </Link>
        ) : null}
      </div>
    </form>
  );
}
