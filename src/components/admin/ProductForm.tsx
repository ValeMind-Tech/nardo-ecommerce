"use client";

import { useActionState } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { productAction, type ActionState } from "@/app/admin/actions";
import { FormMessage, SubmitButton, areaClass, hintClass, inputClass, labelClass, keepTypedValues } from "@/components/admin/FormParts";
import { ImageField } from "@/components/admin/ImageField";
import type { Category, Product } from "@/lib/catalog-types";

export function ProductForm({ product, categories }: { product?: Product; categories: Category[] }) {
  const [state, action] = useActionState<ActionState, FormData>(productAction, null);

  return (
    <form action={action} ref={keepTypedValues} className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
      <input type="hidden" name="id" value={product?.id ?? ""} />
      <input type="hidden" name="currentImage" value={product?.image ?? ""} />

      <div className="flex flex-col gap-5">
        <section className="rounded-[18px] border border-mk-line bg-white p-5 shadow-[0_1px_2px_rgb(16_38_82/0.04)]">
          <h2 className="font-display text-[17px] font-bold text-mk-ink">Informações principais</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className={labelClass} htmlFor="name">
                Nome do produto
              </label>
              <input
                id="name"
                name="name"
                required
                defaultValue={product?.name}
                placeholder="Ex.: Capa de celular anti-impacto"
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass} htmlFor="slug">
                Endereço na loja
              </label>
              <input
                id="slug"
                name="slug"
                defaultValue={product?.slug}
                placeholder="capa-anti-impacto"
                className={inputClass}
              />
              <p className={hintClass}>Deixe vazio para gerar a partir do nome.</p>
            </div>
            <div>
              <label className={labelClass} htmlFor="sku">
                Código (SKU)
              </label>
              <input id="sku" name="sku" required defaultValue={product?.sku} placeholder="NV-0123" className={inputClass} />
            </div>
            <div>
              <label className={labelClass} htmlFor="categorySlug">
                Categoria
              </label>
              <select id="categorySlug" name="categorySlug" required defaultValue={product?.categorySlug ?? ""} className={inputClass}>
                <option value="">Escolha…</option>
                {categories.map((category) => (
                  <option key={category.slug} value={category.slug}>
                    {category.parentSlug ? `— ${category.name}` : category.name}
                  </option>
                ))}
              </select>
              <p className={hintClass}>Subcategorias aparecem recuadas com — abaixo da categoria principal.</p>
            </div>
            <div>
              <label className={labelClass} htmlFor="unitLabel">
                Unidade de venda
              </label>
              <input
                id="unitLabel"
                name="unitLabel"
                required
                defaultValue={product?.unitLabel ?? "unidade"}
                placeholder="unidade, kit com 3, pacote"
                className={inputClass}
              />
            </div>
            <div className="sm:col-span-2">
              <label className={labelClass} htmlFor="shortDescription">
                Descrição curta (aparece no card)
              </label>
              <input
                id="shortDescription"
                name="shortDescription"
                required
                defaultValue={product?.shortDescription}
                placeholder="Uma linha que resume o produto"
                className={inputClass}
              />
            </div>
            <div className="sm:col-span-2">
              <label className={labelClass} htmlFor="description">
                Descrição completa
              </label>
              <textarea id="description" name="description" required rows={5} defaultValue={product?.description} className={areaClass} />
            </div>
          </div>
        </section>

        <section className="rounded-[18px] border border-mk-line bg-white p-5 shadow-[0_1px_2px_rgb(16_38_82/0.04)]">
          <h2 className="font-display text-[17px] font-bold text-mk-ink">Detalhes que ajudam a vender</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className={labelClass} htmlFor="specs">
                Especificações
              </label>
              <textarea
                id="specs"
                name="specs"
                rows={5}
                defaultValue={product?.specs.join("\n")}
                placeholder={"Uma por linha\nEx.: Material: TPU\nCompatível com iPhone 13"}
                className={areaClass}
              />
              <p className={hintClass}>Uma especificação por linha. Aparece na ficha do produto.</p>
            </div>
            <div className="sm:col-span-2">
              <label className={labelClass} htmlFor="variants">
                Opções de compra
              </label>
              <textarea
                id="variants"
                name="variants"
                rows={3}
                required
                defaultValue={product?.variants.join("\n") ?? "Padrão"}
                placeholder={"Uma por linha\nPreto\nAzul\nRosa"}
                className={areaClass}
              />
              <p className={hintClass}>Uma opção por linha. A primeira vem selecionada no produto.</p>
            </div>
          </div>
        </section>
      </div>

      <div className="flex flex-col gap-5">
        <section className="rounded-[18px] border border-mk-line bg-white p-5 shadow-[0_1px_2px_rgb(16_38_82/0.04)]">
          <h2 className="font-display text-[17px] font-bold text-mk-ink">Foto do produto</h2>
          <div className="mt-4">
            <ImageField
              name="imageFile"
              label="Foto principal"
              current={product?.image}
              required={!product}
              hint="JPG, PNG, WebP ou AVIF até 15 MB. O painel otimiza automaticamente."
            />
          </div>
        </section>

        <section className="rounded-[18px] border border-mk-line bg-white p-5 shadow-[0_1px_2px_rgb(16_38_82/0.04)]">
          <h2 className="font-display text-[17px] font-bold text-mk-ink">Preço e estoque</h2>
          <div className="mt-4 grid gap-4">
            <div>
              <label className={labelClass} htmlFor="price">
                Preço de venda (R$)
              </label>
              <input
                id="price"
                name="price"
                required
                inputMode="decimal"
                defaultValue={product ? product.price.toFixed(2).replace(".", ",") : ""}
                placeholder="29,90"
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass} htmlFor="compareAtPrice">
                Preço de varejo (riscado)
              </label>
              <input
                id="compareAtPrice"
                name="compareAtPrice"
                inputMode="decimal"
                defaultValue={product?.compareAtPrice ? product.compareAtPrice.toFixed(2).replace(".", ",") : ""}
                placeholder="49,90"
                className={inputClass}
              />
              <p className={hintClass}>Opcional. Mostra o desconto no card.</p>
            </div>
            <div>
              <label className={labelClass} htmlFor="minSuggestedQty">
                Compra sugerida (unidades)
              </label>
              <input
                id="minSuggestedQty"
                name="minSuggestedQty"
                inputMode="numeric"
                defaultValue={product?.minSuggestedQty ?? ""}
                placeholder="3"
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass} htmlFor="badge">
                Selo
              </label>
              <select id="badge" name="badge" defaultValue={product?.badge ?? ""} className={inputClass}>
                <option value="">Sem selo</option>
                <option value="Mais Vendido">Mais Vendido</option>
                <option value="Oferta">Oferta</option>
                <option value="Novidade">Novidade</option>
              </select>
            </div>
            <label className="flex min-h-11 items-center gap-3 rounded-[12px] bg-[#f7f9fe] px-3 text-[14px] font-medium text-mk-ink">
              <input type="checkbox" name="inStock" defaultChecked={product?.inStock ?? true} className="h-4 w-4 accent-cobalt-700" />
              Disponível para venda
            </label>
            <label className="flex min-h-11 items-center gap-3 rounded-[12px] bg-[#f7f9fe] px-3 text-[14px] font-medium text-mk-ink">
              <input type="checkbox" name="featured" defaultChecked={product?.featured ?? false} className="h-4 w-4 accent-cobalt-700" />
              Dar prioridade na busca
            </label>
          </div>
        </section>

        <div className="flex flex-col gap-3 rounded-[18px] border border-mk-line bg-white p-5">
          <FormMessage state={state} />
          <SubmitButton className="w-full">{product ? "Salvar alterações" : "Cadastrar produto"}</SubmitButton>
          <Link
            href="/admin/produtos"
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-[12px] border border-mk-line bg-white px-4 text-[14px] font-semibold text-mk-ink transition-colors hover:bg-mk-action-tint"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Voltar para produtos
          </Link>
        </div>
      </div>
    </form>
  );
}
