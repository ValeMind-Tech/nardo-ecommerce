"use client";

import { useMemo } from "react";
import { Plus, RotateCcw } from "lucide-react";
import { useCart } from "@/components/cart/CartProvider";
import { useCatalog } from "@/components/catalog/CatalogProvider";
import { useShopper } from "@/components/shopper/ShopperProvider";
import { CATEGORY_AFFINITY } from "@/data/affinity";
import { thumbOf, withBasePath } from "@/lib/assets";
import { formatBRL } from "@/lib/catalog";
import { affinityFor, minOrderClosers } from "@/lib/recommend";

/** Um toque para bater o pedido mínimo: o item e a quantidade que passam menos do valor que falta. */
export function MinOrderCloser({ className = "" }: { className?: string }) {
  const { items, subtotal, addItem } = useCart();
  const { products, store, productById } = useCatalog();

  const closers = useMemo(() => {
    const inCart = items.map((i) => productById(i.productId)).filter(Boolean);
    return minOrderClosers(products, {
      subtotal,
      minOrder: store.wholesaleMinOrder,
      cartProductIds: new Set(items.map((i) => i.productId)),
      affinity: affinityFor(inCart.map((p) => p!.categorySlug), CATEGORY_AFFINITY),
    });
  }, [items, subtotal, products, store.wholesaleMinOrder, productById]);

  if (closers.length === 0) return null;

  return (
    <section aria-labelledby="fechar-minimo" className={`bg-white p-4 shadow-[0_1px_2px_rgb(0_0_0/0.12)] ${className}`}>
      <h3 id="fechar-minimo" className="text-[16px] font-semibold leading-5 text-mk-ink">
        {items.length ? "Feche o mínimo com um toque" : "Comece por um item que já bate o mínimo"}
      </h3>
      <p className="mt-0.5 text-[13px] text-mk-soft">Quantidade calculada para passar o mínimo o menos possível</p>
      <ul className="mt-3 divide-y divide-mk-line">
        {closers.map(({ product, quantity, total }) => (
          <li key={product.id} className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0">
            <img
              src={withBasePath(thumbOf(product.image))}
              alt=""
              width={48}
              height={48}
              loading="lazy"
              className="h-12 w-12 shrink-0 rounded-[4px] border border-mk-line object-cover"
            />
            <div className="min-w-0 flex-1">
              <p className="line-clamp-1 text-[14px] text-mk-ink">{product.name}</p>
              <p className="tabular-nums text-[13px] text-mk-soft">
                {quantity} un. × {formatBRL(product.price)} = <strong className="font-semibold text-mk-ink">{formatBRL(total)}</strong>
              </p>
            </div>
            <button
              type="button"
              onClick={() => addItem(product, product.variants[0] ?? "Padrão", quantity)}
              aria-label={`Adicionar ${quantity} ${quantity === 1 ? "unidade" : "unidades"} de ${product.name}`}
              className="tabular-nums inline-flex h-11 shrink-0 items-center gap-1 rounded-[4px] bg-mk-action-tint px-3 text-[14px] font-semibold text-cobalt-700 transition-colors hover:bg-cobalt-100 active:bg-cobalt-200"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              {quantity}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Repete as linhas do último pedido enviado que ainda existem e têm estoque. */
export function ReorderLast() {
  const { orders, hydrated } = useShopper();
  const { addItem } = useCart();
  const { productById } = useCatalog();

  const lines = useMemo(
    () =>
      (orders[0]?.lines ?? []).flatMap((l) => {
        const product = productById(l.productId);
        return product?.inStock && (product.variants.length ? product.variants : ["Padrão"]).includes(l.variant) ? [{ product, variant: l.variant, quantity: l.quantity }] : [];
      }),
    [orders, productById],
  );

  if (!hydrated || lines.length === 0) return null;
  const total = lines.reduce((sum, l) => sum + l.product.price * l.quantity, 0);
  const date = new Date(orders[0].at).toLocaleDateString("pt-BR", { day: "2-digit", month: "short" });

  return (
    <button
      type="button"
      onClick={() => lines.forEach((l) => addItem(l.product, l.variant, l.quantity))}
      className="mt-6 flex w-full max-w-xs items-center gap-3 rounded-[6px] border border-mk-line bg-white p-3 text-left transition-colors hover:border-cobalt-700"
    >
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-mk-action-tint text-cobalt-700">
        <RotateCcw className="h-5 w-5" aria-hidden="true" />
      </span>
      <span>
        <span className="block text-[14px] font-semibold text-mk-ink">Repetir pedido de {date}</span>
        <span className="tabular-nums block text-[13px] text-mk-soft">
          {lines.length} {lines.length === 1 ? "item" : "itens"} · {formatBRL(total)}
        </span>
      </span>
    </button>
  );
}
