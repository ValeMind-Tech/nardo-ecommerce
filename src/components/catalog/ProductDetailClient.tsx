"use client";

import { useState } from "react";
import { Check, MessageCircle, Minus, Plus, ShieldCheck, ShoppingBag, Store } from "lucide-react";
import { useCart } from "@/components/cart/CartProvider";
import type { Product } from "@/data/products";
import { STORE } from "@/data/store";
import { withBasePath } from "@/lib/assets";
import { formatBRL } from "@/lib/catalog";
import { buildProductQuestionUrl } from "@/lib/whatsapp";

export function ProductDetailClient({ product }: { product: Product }) {
  const { addItem } = useCart();
  const [selectedVariant, setSelectedVariant] = useState(product.variants[0] ?? "Padrão");
  const [quantity, setQuantity] = useState(1);

  const discountPct = product.compareAtPrice
    ? Math.round(((product.compareAtPrice - product.price) / product.compareAtPrice) * 100)
    : 0;

  return (
    <div className="grid gap-8 lg:grid-cols-12 lg:gap-12">
      {/* Image */}
      <div className="lg:col-span-6">
        <div className="relative overflow-hidden rounded-2xl border border-[#dce4f0] bg-[#f3f5f9]">
          <div className="aspect-square w-full">
            <img
              src={withBasePath(product.image)}
              alt={product.name}
              className="h-full w-full object-cover"
            />
          </div>
          <div className="pointer-events-none absolute left-4 top-4 flex flex-wrap gap-2">
            {product.badge ? (
              <span
                className={`rounded-md px-3 py-1 text-xs font-bold uppercase tracking-wide ${
                  product.badge === "Oferta"
                    ? "bg-[#f5c400] text-[#0b1f4b]"
                    : product.badge === "Mais Vendido"
                      ? "bg-[#0b1f4b] text-[#e8c563]"
                      : "bg-[#164bb8] text-white"
                }`}
              >
                {product.badge}
              </span>
            ) : null}
            {discountPct >= 15 ? (
              <span className="tabular-nums rounded-md bg-white/95 px-2.5 py-1 text-xs font-bold text-[#0b1f4b] shadow-xs">
                -{discountPct}%
              </span>
            ) : null}
          </div>
        </div>
      </div>

      {/* Purchase panel */}
      <div className="flex flex-col lg:col-span-6">
        <div className="flex flex-wrap items-center gap-3 text-xs font-semibold text-[#475569]">
          <span className="tabular-nums">SKU {product.sku}</span>
          <span>·</span>
          <span className="text-[#15803d]">Disponível para pedido</span>
        </div>

        <h1 className="mt-2 font-display text-3xl font-extrabold uppercase leading-tight text-[#0b1f4b] sm:text-4xl">
          {product.name}
        </h1>

        <p className="mt-3 text-base leading-relaxed text-[#334155]">{product.description}</p>

        {/* Price block */}
        <div className="mt-6 rounded-xl border border-[#dce4f0] bg-white p-5">
          <div className="flex flex-wrap items-baseline gap-3">
            <span className="tabular-nums font-display text-4xl font-extrabold leading-none text-[#0b1f4b]">
              {formatBRL(product.price)}
            </span>
            {product.compareAtPrice ? (
              <span className="tabular-nums text-base font-medium text-[#475569] line-through">
                {formatBRL(product.compareAtPrice)}
              </span>
            ) : null}
          </div>
          <p className="mt-1 text-sm font-medium text-[#475569]">
            Preço {product.unitLabel} · Pedido mínimo atacado: {formatBRL(STORE.wholesaleMinOrder)}
          </p>
        </div>

        {/* Variant selector */}
        {product.variants.length > 0 ? (
          <div className="mt-6">
            <p className="text-sm font-bold text-[#0b1f4b]">
              Opção selecionada:{" "}
              <span className="font-semibold text-[#164bb8]">{selectedVariant}</span>
            </p>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {product.variants.map((variant) => {
                const active = variant === selectedVariant;
                return (
                  <button
                    key={variant}
                    type="button"
                    onClick={() => setSelectedVariant(variant)}
                    className={`h-10 rounded-lg border px-4 text-sm font-semibold transition ${
                      active
                        ? "border-[#164bb8] bg-[#e9f0fd] text-[#0b1f4b]"
                        : "border-[#c2d0e6] bg-white text-[#334155] hover:border-[#164bb8]"
                    }`}
                  >
                    {variant}
                  </button>
                );
              })}
            </div>
          </div>
        ) : null}

        {/* Quantity + wholesale shortcuts */}
        <div className="mt-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-bold text-[#0b1f4b]">Quantidade</p>
            <span className="tabular-nums text-sm font-semibold text-[#334155]">
              Subtotal do item:{" "}
              <strong className="text-[#0b1f4b]">{formatBRL(product.price * quantity)}</strong>
            </span>
          </div>

          <div className="mt-2.5 flex flex-wrap items-center gap-2.5">
            <div className="inline-flex h-12 items-center rounded-lg border border-[#c2d0e6] bg-white">
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                aria-label="Diminuir quantidade"
                className="flex h-full w-11 items-center justify-center text-[#0b1f4b] transition hover:bg-[#eef2f8]"
              >
                <Minus className="h-4 w-4" />
              </button>
              <span className="tabular-nums min-w-[3rem] text-center text-base font-bold text-[#0b1f4b]">
                {quantity}
              </span>
              <button
                type="button"
                onClick={() => setQuantity((q) => q + 1)}
                aria-label="Aumentar quantidade"
                className="flex h-full w-11 items-center justify-center text-[#0b1f4b] transition hover:bg-[#eef2f8]"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>

            <div className="flex items-center gap-1.5">
              {[5, 10, 20].map((pack) => {
                const isSelected = quantity === pack;
                return (
                  <button
                    key={pack}
                    type="button"
                    onClick={() => setQuantity(pack)}
                    className={`tabular-nums h-12 rounded-lg border px-3.5 text-xs font-bold transition ${
                      isSelected
                        ? "border-[#164bb8] bg-[#164bb8] text-white"
                        : "border-[#c2d0e6] bg-white text-[#164bb8] hover:border-[#164bb8] hover:bg-[#e9f0fd]"
                    }`}
                  >
                    {pack} un
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* CTAs */}
        <div className="mt-7 flex flex-col gap-3 sm:flex-row">
          <button
            type="button"
            onClick={() => addItem(product, selectedVariant, quantity)}
            className="flex h-13 flex-1 items-center justify-center gap-2 rounded-lg bg-[#164bb8] px-6 text-sm font-extrabold uppercase tracking-wide text-white shadow-sm transition hover:bg-[#103a94]"
          >
            <ShoppingBag className="h-5 w-5" aria-hidden="true" />
            Adicionar ao Pedido
          </button>
          <a
            href={buildProductQuestionUrl(product.name, product.sku)}
            target="_blank"
            rel="noreferrer"
            className="flex h-13 items-center justify-center gap-2 rounded-lg bg-[#15803d] px-5 text-sm font-bold text-white transition hover:bg-[#166534]"
          >
            <MessageCircle className="h-5 w-5" aria-hidden="true" />
            Tirar dúvida
          </a>
        </div>

        {/* Highlights */}
        <ul className="mt-7 space-y-2.5 border-t border-[#dce4f0] pt-6">
          {product.specs.map((spec) => (
            <li key={spec} className="flex items-start gap-2.5 text-sm text-[#334155]">
              <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#164bb8]" aria-hidden="true" />
              <span>{spec}</span>
            </li>
          ))}
        </ul>

        <div className="mt-6 grid gap-3 border-t border-[#dce4f0] pt-5 text-xs text-[#475569] sm:grid-cols-2">
          <div className="flex items-start gap-2">
            <Store className="mt-0.5 h-4 w-4 shrink-0 text-[#8a6412]" aria-hidden="true" />
            <span>Retirada rápida na loja: {STORE.addressShort}</span>
          </div>
          <div className="flex items-start gap-2">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#8a6412]" aria-hidden="true" />
            <span>Estoque e entrega confirmados direto no WhatsApp</span>
          </div>
        </div>
      </div>
    </div>
  );
}
