"use client";

import Link from "next/link";
import { Heart, ShoppingBag } from "lucide-react";
import { ProductCard } from "@/components/catalog/ProductCard";
import { useCatalog } from "@/components/catalog/CatalogProvider";
import { useCart } from "@/components/cart/CartProvider";
import { useShopper } from "@/components/shopper/ShopperProvider";
import type { Product } from "@/lib/catalog-types";
import { formatBRL } from "@/lib/catalog";

export function SavedList() {
  const { saved, hydrated } = useShopper();
  const { addItem, openCart } = useCart();
  const { productById } = useCatalog();
  const products = saved.map(productById).filter((p): p is Product => Boolean(p?.inStock));
  const qty = (p: Product) => p.minSuggestedQty ?? 1;
  const total = products.reduce((sum, p) => sum + p.price * qty(p), 0);

  const addAll = () => {
    products.forEach((p) => addItem(p, p.variants[0] ?? "Padrão", qty(p)));
    openCart();
  };

  return (
    <div className="nv-container pb-12 pt-4 lg:pt-6">
      <nav aria-label="Você está em" className="hidden text-[13px] text-mk-soft lg:block">
        <Link href="/" className="text-cobalt-700 hover:underline">
          Início
        </Link>
        <span aria-hidden="true"> › </span>
        <span aria-current="page">Minha lista</span>
      </nav>

      <div className="mt-1 flex flex-col gap-4 lg:mt-3 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-[20px] font-semibold leading-7 text-mk-ink sm:text-[24px]">
            Lista de reposição
            {hydrated && products.length ? (
              <span className="tabular-nums ml-2 text-[14px] font-normal text-mk-soft">
                {products.length} {products.length === 1 ? "produto" : "produtos"}
              </span>
            ) : null}
          </h1>
          <p className="mt-1 max-w-2xl text-[14px] leading-5 text-mk-soft">
            Toque no coração de qualquer produto para guardar aqui. A lista fica neste aparelho e vira pedido em um toque.
          </p>
        </div>
      </div>

      {!hydrated ? (
        <div className="mk-panel mt-4 h-48 animate-pulse" />
      ) : products.length === 0 ? (
        <div className="mk-panel mt-4 px-6 py-12 text-center">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-mk-action-tint text-cobalt-700">
            <Heart className="h-6 w-6" aria-hidden="true" />
          </span>
          <h2 className="mt-4 text-[20px] font-semibold text-mk-ink">Sua lista está vazia</h2>
          <p className="mx-auto mt-1 max-w-md text-[14px] leading-5 text-mk-soft">
            Salve os itens que você repõe toda semana e monte o próximo pedido sem procurar de novo.
          </p>
          <Link
            href="/catalogo"
            className="mt-6 inline-flex h-11 items-center rounded-[4px] bg-cobalt-700 px-5 text-[14px] font-semibold text-white transition-colors hover:bg-cobalt-800"
          >
            Explorar o catálogo
          </Link>
        </div>
      ) : (
        <>
          <div className="mk-panel mt-4 flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
            <div className="text-[14px] leading-5 text-mk-soft">
              <p>Na quantidade mínima sugerida de cada item</p>
              <p className="tabular-nums mt-0.5 text-[20px] leading-7 text-mk-ink">{formatBRL(total)}</p>
            </div>
            <button
              type="button"
              onClick={addAll}
              className="inline-flex h-12 items-center justify-center gap-2 rounded-[4px] bg-cobalt-700 px-6 text-[14px] font-semibold text-white transition-colors hover:bg-cobalt-800 active:bg-cobalt-900"
            >
              <ShoppingBag className="h-4 w-4" aria-hidden="true" />
              Montar pedido com a lista
            </button>
          </div>
          <ul className="-mx-3 mt-3 grid grid-cols-2 gap-2 sm:mx-0 sm:grid-cols-3 sm:gap-3 lg:gap-4 xl:grid-cols-5">
            {products.map((p) => (
              <li key={p.id} className="flex">
                <ProductCard product={p} compact />
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
