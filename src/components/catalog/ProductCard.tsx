"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Check, Heart, Play, Plus } from "lucide-react";
import { useCart } from "@/components/cart/CartProvider";
import { useCatalog } from "@/components/catalog/CatalogProvider";
import { useShopper } from "@/components/shopper/ShopperProvider";
import { Price } from "@/components/ui/Price";
import { InlineVideo, useMediaQuery } from "@/components/video/InlineVideo";
import type { Product } from "@/lib/catalog-types";
import { responsiveImage, withBasePath } from "@/lib/assets";
import { saoPauloClock } from "@/lib/hours";
import { formatDuration } from "@/lib/videos";

const noSubscribe = () => () => {};

/**
 * Card de anúncio no padrão de marketplace. `frame="panel"` é o card solto sobre o chão cinza;
 * `frame="flat"` é o card dentro de um painel branco (prateleira), sem sombra própria em repouso.
 */
export function ProductCard({
  product,
  compact = false,
  eager = false,
  frame = "panel",
}: {
  product: Product;
  compact?: boolean;
  eager?: boolean;
  frame?: "panel" | "flat";
}) {
  const { addItem } = useCart();
  const { saved, toggleSaved } = useShopper();
  const { videosForProduct, hours, store } = useCatalog();
  const isSaved = saved.includes(product.id);
  const href = `/produto/${product.slug}`;
  const video = videosForProduct(product.id)[0];
  const canHover = useMediaQuery("(hover: hover) and (pointer: fine)");
  const [engaged, setEngaged] = useState(false);
  const pickup = useSyncExternalStore(
    noSubscribe,
    () => {
      const { day, hour } = saoPauloClock(new Date());
      return hour < (hours[day]?.close ?? 17) ? "hoje" : "amanhã";
    },
    () => "hoje",
  );
  const [added, setAdded] = useState(false);
  const addedTimer = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(addedTimer.current), []);

  function quickAdd() {
    addItem(product, product.variants[0] ?? "Padrão", 1);
    setAdded(true);
    window.clearTimeout(addedTimer.current);
    addedTimer.current = window.setTimeout(() => setAdded(false), 1600);
  }

  const resting = frame === "panel" ? "shadow-[0_1px_2px_rgb(0_0_0/0.12)]" : "";

  return (
    <article
      className={`mare-product group relative flex w-full flex-col overflow-hidden transition-shadow duration-300 hover:shadow-[0_7px_16px_rgb(0_0_0/0.1)] ${resting}`}
      onPointerEnter={() => setEngaged(true)}
      onPointerLeave={() => setEngaged(false)}
      onFocus={() => setEngaged(true)}
      onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setEngaged(false)}
    >
      <div className="relative aspect-square overflow-hidden border-b border-mk-line bg-white">
        <img
          {...responsiveImage(product.image, 800)}
          sizes="(min-width: 1024px) 240px, 50vw"
          alt=""
          width={480}
          height={480}
          loading={eager ? "eager" : "lazy"}
          className="h-full w-full object-cover"
        />
        {video ? (
          <>
            <InlineVideo video={video} poster={false} gate={!canHover || engaged} className="absolute inset-0" />
            <span className="tabular-nums pointer-events-none absolute bottom-2 left-2 flex items-center gap-1 rounded-[4px] bg-cobalt-950/80 py-1 pl-1.5 pr-2 text-[11px] font-bold leading-none text-white backdrop-blur-sm">
              <Play className="h-3 w-3 fill-white" aria-hidden="true" />
              {video.source === "preview" ? "Prévia " : ""}
              {formatDuration(video.durationSec)}
            </span>
          </>
        ) : null}
      </div>

      <div className={`flex flex-1 flex-col ${compact ? "gap-1.5 px-3 pb-3.5 pt-3" : "gap-2 px-3 pb-3.5 pt-3 sm:px-4 sm:pb-4 sm:pt-3.5"}`}>
        {product.badge === "Mais Vendido" ? (
          <span className="self-start rounded-[3px] bg-mk-hot px-1.5 py-[3px] text-[11px] font-bold leading-none text-white">
            MAIS VENDIDO
          </span>
        ) : product.badge ? (
          <span className="self-start rounded-[3px] bg-mk-action-tint px-1.5 py-[3px] text-[11px] font-semibold leading-none text-cobalt-700">
            {product.badge}
          </span>
        ) : null}

        <h3 className="line-clamp-2 text-[14px] font-normal leading-[18px] text-mk-ink">
          <Link
            href={href}
            className="outline-none after:absolute after:inset-0 after:z-[1] after:rounded-[6px] after:content-[''] focus-visible:after:outline focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-cobalt-700"
          >
            {product.name}
            {video ? <span className="sr-only">{video.source === "preview" ? ", com vídeo de prévia" : ", com vídeo"}</span> : null}
          </Link>
        </h3>

        <div className="mt-auto pt-0.5">
          <Price value={product.price} compareAt={product.compareAtPrice} size={compact ? "sm" : "md"} />
          <p className="mt-1 text-[12px] leading-4 text-mk-soft">{product.unitLabel}</p>
          {product.inStock ? (
            <p className="mt-1.5 text-[12px] font-semibold leading-4 text-mk-deal sm:text-[13px]">Retire {pickup} em {store.city.replace(/\/.*$/, "")}</p>
          ) : (
            <p className="mt-1.5 text-[12px] font-semibold leading-4 text-mk-soft sm:text-[13px]">Sem estoque no momento</p>
          )}
        </div>
      </div>

      <button
        type="button"
        onClick={() => toggleSaved(product.id)}
        aria-pressed={isSaved}
        aria-label={isSaved ? `Tirar ${product.name} da minha lista` : `Salvar ${product.name} na minha lista`}
        className="absolute right-1 top-1 z-[2] flex h-11 w-11 items-center justify-center rounded-full text-cobalt-700 transition-transform active:scale-90"
      >
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white shadow-[0_1px_3px_rgb(0_0_0/0.2)]">
          <Heart className={`h-4 w-4 ${isSaved ? "fill-cobalt-700" : ""}`} aria-hidden="true" />
        </span>
      </button>

      {/* Fica no canto da foto: o card inteiro é link, só o "+" e o coração ficam acima dele. */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-[2] aspect-square">
        {product.inStock ? <button
          type="button"
          onClick={quickAdd}
          aria-label={`Adicionar ${product.name} ao pedido`}
          className="pointer-events-auto absolute bottom-1 right-1 flex h-11 w-11 items-center justify-center rounded-full"
        >
          <span
            className={`flex h-9 w-9 items-center justify-center rounded-full text-white shadow-[0_1px_4px_rgb(0_0_0/0.25)] transition-colors ${
              added ? "bg-mk-deal" : "bg-cobalt-700 hover:bg-cobalt-800 active:bg-cobalt-900"
            }`}
          >
            {added ? <Check className="h-5 w-5" aria-hidden="true" /> : <Plus className="h-5 w-5" aria-hidden="true" />}
          </span>
        </button> : null}
        <span className="sr-only" role="status">
          {added ? `${product.name} adicionado ao pedido` : ""}
        </span>
      </div>
    </article>
  );
}
