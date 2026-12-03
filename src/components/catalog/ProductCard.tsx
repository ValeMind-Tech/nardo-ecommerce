"use client";

import Link from "next/link";
import { Plus, ShoppingBag } from "lucide-react";
import { useCart } from "@/components/cart/CartProvider";
import type { Product } from "@/data/products";
import { withBasePath } from "@/lib/assets";
import { formatBRL, getCategoryBySlug } from "@/lib/catalog";

export function ProductCard({ product }: { product: Product }) {
  const { addItem } = useCart();
  const category = getCategoryBySlug(product.categorySlug);
  const defaultVariant = product.variants[0] ?? "Padrão";

  const discountPct = product.compareAtPrice
    ? Math.round(((product.compareAtPrice - product.price) / product.compareAtPrice) * 100)
    : 0;

  return (
    <article className="group flex flex-col overflow-hidden rounded-xl border border-[#dce4f0] bg-white transition-all duration-200 hover:-translate-y-0.5 hover:border-[#164bb8]/40 hover:shadow-[0_12px_28px_-14px_rgba(11,31,75,0.22)]">
      <Link
        href={`/produto/${product.slug}`}
        className="relative aspect-square w-full overflow-hidden bg-[#f3f5f9]"
      >
        <img
          src={withBasePath(product.image)}
          alt={product.name}
          loading="lazy"
          className="h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.04]"
        />
        <div className="pointer-events-none absolute left-3 top-3 flex flex-wrap gap-1.5">
          {product.badge ? (
            <span
              className={`rounded-md px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide ${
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
            <span className="tabular-nums rounded-md bg-white/95 px-2 py-1 text-[11px] font-bold text-[#0b1f4b] shadow-xs">
              -{discountPct}%
            </span>
          ) : null}
        </div>
      </Link>

      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-center justify-between gap-2 text-xs text-[#475569]">
          <span className="truncate font-medium">{category?.shortName ?? "Atacado"}</span>
          <span className="tabular-nums shrink-0 text-[11px] text-[#475569]">{product.sku}</span>
        </div>

        <h3 className="mt-1.5 line-clamp-2 text-[15px] font-bold leading-snug text-[#0b1f4b]">
          <Link
            href={`/produto/${product.slug}`}
            className="transition hover:text-[#164bb8]"
          >
            {product.name}
          </Link>
        </h3>

        <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-[#475569]">
          {product.shortDescription}
        </p>

        <div className="mt-auto pt-4">
          <div className="flex items-baseline gap-2">
            <span className="tabular-nums font-display text-2xl font-extrabold leading-none text-[#0b1f4b]">
              {formatBRL(product.price)}
            </span>
            {product.compareAtPrice ? (
              <span className="tabular-nums text-xs font-medium text-[#475569] line-through">
                {formatBRL(product.compareAtPrice)}
              </span>
            ) : null}
          </div>
          <p className="mt-0.5 text-xs font-medium text-[#475569]">{product.unitLabel}</p>

          <div className="mt-3.5 flex items-center gap-2">
            <button
              type="button"
              onClick={() => addItem(product, defaultVariant, 1)}
              className="flex h-10 flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#164bb8] px-3 text-xs font-bold uppercase tracking-wide text-white transition hover:bg-[#103a94]"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Adicionar
            </button>
            <Link
              href={`/produto/${product.slug}`}
              aria-label={`Ver detalhes de ${product.name}`}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#c2d0e6] text-[#0b1f4b] transition hover:border-[#164bb8] hover:bg-[#e9f0fd] hover:text-[#164bb8]"
            >
              <ShoppingBag className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>
    </article>
  );
}
