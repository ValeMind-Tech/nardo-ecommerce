"use client";

import { useActionState } from "react";
import Link from "next/link";
import { campaignAction, type ActionState } from "@/app/admin/actions";
import { FormMessage, SubmitButton, areaClass, hintClass, inputClass, labelClass, keepTypedValues } from "@/components/admin/FormParts";
import { ImageField } from "@/components/admin/ImageField";
import type { Campaign, Product } from "@/lib/catalog-types";

export function CampaignForm({
  campaign,
  products,
  active = true,
  sortOrder,
}: {
  campaign?: Campaign;
  products: Product[];
  active?: boolean;
  sortOrder?: number;
}) {
  const [state, action] = useActionState<ActionState, FormData>(campaignAction, null);

  return (
    <form action={action} ref={keepTypedValues} className="mt-4 grid gap-4 sm:grid-cols-2">
      {campaign ? <input type="hidden" name="id" value={campaign.id} /> : null}
      <input type="hidden" name="currentPhoto" value={campaign?.photo ?? ""} />
      <div className="sm:col-span-2">
        <ImageField
          name="photoFile"
          label="Foto da campanha"
          current={campaign?.photo}
          required={!campaign}
          hint="Foto larga, como as do site. JPG, PNG ou WebP até 15 MB."
        />
      </div>
      <div>
        <label className={labelClass} htmlFor="title">
          Título
        </label>
        <input id="title" name="title" required defaultValue={campaign?.title} placeholder="Perfumes árabes" className={inputClass} />
      </div>
      <div>
        <label className={labelClass} htmlFor="productId">
          Produto em destaque
        </label>
        <select id="productId" name="productId" required defaultValue={campaign?.productId ?? ""} className={inputClass}>
          <option value="">Escolha…</option>
          {products.map((product) => (
            <option key={product.id} value={product.id}>
              {product.name}
            </option>
          ))}
        </select>
      </div>
      <div className="sm:col-span-2">
        <label className={labelClass} htmlFor="line">
          Linha de apoio
        </label>
        <input
          id="line"
          name="line"
          required
          defaultValue={campaign?.line}
          placeholder="Uma frase curta que aparece ao lado do título"
          className={inputClass}
        />
      </div>
      <div>
        <label className={labelClass} htmlFor="sortOrder">
          Ordem na vitrine
        </label>
        <input
          id="sortOrder"
          name="sortOrder"
          inputMode="numeric"
          defaultValue={sortOrder ?? ""}
          placeholder="0"
          className={inputClass}
        />
        <p className={hintClass}>Menor número aparece primeiro.</p>
      </div>
      <label className="flex min-h-11 items-center gap-3 self-end rounded-[12px] bg-[#f7f9fe] px-3 text-[14px] font-medium text-mk-ink">
        <input type="checkbox" name="active" defaultChecked={active} className="h-4 w-4 accent-cobalt-700" />
        Campanha publicada
      </label>
      <fieldset className="sm:col-span-2">
        <legend className={labelClass}>Vídeos no carrossel da campanha</legend>
        <p className={hintClass}>Marque os produtos cujos vídeos aparecem ao lado desta campanha.</p>
        <div className="mt-2 grid max-h-52 gap-1 overflow-y-auto rounded-[12px] border border-mk-line bg-[#f9fbff] p-2 sm:grid-cols-2">
          {products.map((product) => (
            <label key={product.id} className="flex min-h-10 items-center gap-2 rounded-[8px] px-2 text-[13px] text-mk-ink hover:bg-white">
              <input
                type="checkbox"
                name="videos"
                value={product.id}
                defaultChecked={campaign?.videos?.includes(product.id) ?? false}
                className="h-4 w-4 shrink-0 accent-cobalt-700"
              />
              <span className="truncate">{product.name}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <div className="sm:col-span-2">
        <FormMessage state={state} />
      </div>
      <div className="flex items-center gap-3 sm:col-span-2">
        <SubmitButton>{campaign ? "Salvar campanha" : "Criar campanha"}</SubmitButton>
        {campaign ? (
          <Link href="/admin/campanhas" className="text-[13px] font-semibold text-mk-soft hover:text-mk-ink">
            Cancelar edição
          </Link>
        ) : null}
      </div>
    </form>
  );
}
