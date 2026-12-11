"use client";

import Link from "next/link";
import { Plus } from "lucide-react";
import { useCart } from "@/components/cart/CartProvider";
import { InlineVideo, PreviewChip } from "@/components/video/InlineVideo";
import type { Product } from "@/data/products";
import type { ProductVideo } from "@/data/videos";
import { offPct, priceParts } from "@/lib/price";
import { formatBRL } from "@/lib/catalog";

const SIZE = {
  hero: { name: "text-[15px] lg:text-[16px]", price: "text-[1.65rem] lg:text-[1.9rem]", pad: "p-3 lg:p-4", button: "h-11 text-[14px]" },
  shelf: { name: "text-[13px]", price: "text-[1.35rem]", pad: "p-2.5", button: "h-11 text-[13px]" },
} as const;

interface ShoppableVideoProps {
  video: ProductVideo;
  product: Product;
  size?: keyof typeof SIZE;
  priority?: boolean;
  className?: string;
}

/**
 * Vídeo vertical que vende sozinho: toca mudo quando aparece, mostra nome e preço por cima
 * e adiciona ao pedido sem sair da vitrine. O toque no vídeo abre o feed naquele item.
 */
export function ShoppableVideo({ video, product, size = "shelf", priority = false, className = "" }: ShoppableVideoProps) {
  const { addItem } = useCart();
  const s = SIZE[size];
  const variant = product.variants[0] ?? "Padrão";
  const qty = product.minSuggestedQty ?? 1;
  const off = offPct(product.price, product.compareAtPrice);
  const { reais, cents } = priceParts(product.price);
  const addLabel = qty > 1 ? `Adicionar ${qty} un.` : "Adicionar";

  return (
    <div className={`group relative aspect-[9/16] overflow-hidden rounded-tile bg-cobalt-950 ${className}`}>
      <InlineVideo video={video} priority={priority} sizes="(min-width: 1024px) 300px, 60vw" className="absolute inset-0 transition-transform duration-700 ease-[var(--ease-glaze)] group-hover:scale-[1.03]" />

      <Link
        href={`/videos?v=${video.id}`}
        aria-label={`Assistir vídeo${video.source === "preview" ? " de prévia" : ""} de ${product.name}`}
        className="absolute inset-0 z-10 focus-visible:outline-offset-[-4px]"
      />

      <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-start justify-between gap-2 p-2.5">
        {video.source === "preview" ? <PreviewChip /> : <span />}
        {off > 0 ? (
          <span className="tabular-nums whitespace-nowrap rounded-[4px] bg-white px-1.5 py-1 text-[12px] font-bold leading-none text-mk-deal">
            {size === "hero" ? `${off}% OFF` : `\u2212${off}%`}
          </span>
        ) : null}
      </div>

      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-[62%] bg-gradient-to-t from-cobalt-950 via-cobalt-950/70 to-transparent"
      />

      <div className={`pointer-events-none absolute inset-x-0 bottom-0 z-20 flex flex-col gap-2 text-white ${s.pad}`}>
        <p className={`line-clamp-2 font-semibold leading-snug ${s.name}`}>{product.name}</p>
        <p className="tabular-nums flex flex-wrap items-baseline gap-x-2 leading-none">
          <span className="sr-only">{formatBRL(product.price)}</span>
          <span aria-hidden="true" className={`font-extrabold ${s.price}`}>
            R$ {reais}
            <sup className="ml-0.5 align-[0.55em] text-[0.5em]">{cents}</sup>
          </span>
          {product.compareAtPrice && off > 0 ? (
            <s className="text-[12px] text-cobalt-200">
              <span className="sr-only">antes </span>
              {formatBRL(product.compareAtPrice)}
            </s>
          ) : null}
        </p>
        <button
          type="button"
          onClick={() => addItem(product, variant, qty)}
          aria-label={`${addLabel}${qty > 1 ? " de" : ""} ${product.name} ao pedido`}
          className={`pointer-events-auto relative z-30 flex w-full items-center justify-center gap-1.5 rounded-[4px] bg-white px-3 font-bold text-cobalt-950 transition-[background-color,transform] duration-150 ease-out hover:bg-cobalt-50 active:scale-[0.97] active:bg-cobalt-100 ${s.button}`}
        >
          <Plus className="h-4 w-4" strokeWidth={2.5} aria-hidden="true" />
          {addLabel}
        </button>
      </div>
    </div>
  );
}
