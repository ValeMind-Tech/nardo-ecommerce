"use client";

import Link from "next/link";
import { useRef } from "react";
import { ArrowLeft, ArrowRight, Plus } from "lucide-react";
import { useShopper } from "@/components/shopper/ShopperProvider";
import { useCatalog } from "@/components/catalog/CatalogProvider";
import { formatBRL } from "@/lib/catalog";
import { thumbOf, withBasePath } from "@/lib/assets";
import { useCart } from "./CartProvider";

export function CartShelf() {
  const { hydrated, sessionViewed } = useShopper();
  const { addItem, closeCart } = useCart();
  const { filter, productById } = useCatalog();
  const track = useRef<HTMLUListElement>(null);
  const viewed = sessionViewed.flatMap(id => {
    const product = productById(id);
    return product ? [product] : [];
  });
  const products = viewed.length ? viewed : filter({ badge: "Mais Vendido" });
  if (!hydrated || !products.length) return null;

  function scroll(direction: number) {
    const list = track.current!;
    const end = list.scrollWidth - list.clientWidth;
    const step = list.children[1].getBoundingClientRect().left - list.children[0].getBoundingClientRect().left;
    const wrap = direction > 0 ? list.scrollLeft >= end - 2 : list.scrollLeft <= 2;
    list.scrollTo({
      left: wrap ? (direction > 0 ? 0 : end) : list.scrollLeft + step * direction,
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
    });
  }

  return (
    <section aria-labelledby="cart-shelf-title" className="bg-white px-4 pb-4 pt-2">
      <div className="mare-controls mb-2 min-h-11">
        <h3 id="cart-shelf-title" className="mr-auto font-semibold text-mk-ink">
          {viewed.length ? "Vistos nesta sessão" : "Mais vendidos"}
        </h3>
        {products.length > 2 && (
          <>
            <button type="button" aria-label="Produtos anteriores" onClick={() => scroll(-1)}><ArrowLeft /></button>
            <button type="button" aria-label="Próximos produtos" onClick={() => scroll(1)}><ArrowRight /></button>
          </>
        )}
      </div>
      <ul ref={track} className="nv-shelf-track flex snap-x snap-mandatory gap-3 overflow-x-auto">
        {products.map(p => (
          <li key={p.id} className="relative min-w-0 max-w-full flex-[1_0_max(42%,136px)] snap-start rounded-2xl bg-mk-action-tint">
            <Link href={`/produto/${p.slug}`} onClick={closeCart}
              className="flex h-full flex-col gap-2 rounded-2xl p-2 focus-visible:outline-offset-[-3px]">
              <img src={withBasePath(thumbOf(p.image))} width={160} height={100} alt=""
                className="h-24 w-full rounded-xl object-contain bg-[#e7ebf2]" />
              <span className="line-clamp-2 px-1 text-[13px] font-medium leading-4">{p.name}</span>
              <strong className="mt-auto flex min-h-10 items-center pr-10 text-[13px] tabular-nums">{formatBRL(p.price)}</strong>
            </Link>
            {p.inStock && (
              <button type="button" aria-label={`Adicionar uma unidade de ${p.name}`}
                className="absolute bottom-1.5 right-1.5 grid size-11 place-items-center rounded-full bg-cobalt-700 text-white transition-transform active:scale-95"
                onClick={() => addItem(p, p.variants[0] ?? "Padrão", 1)}>
                <Plus size={19} />
              </button>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
