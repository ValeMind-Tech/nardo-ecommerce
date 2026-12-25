"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { Minus, Plus, ShoppingBag, X } from "lucide-react";
import { MinOrderCloser, ReorderLast } from "@/components/cart/CartBoosters";
import { CartShelf } from "./CartShelf";
import { useCart } from "@/components/cart/CartProvider";
import { UnavailableNotice } from "@/components/cart/UnavailableNotice";
import { Price } from "@/components/ui/Price";
import { TesseraMeter } from "@/components/ui/TesseraMeter";
import { thumbOf, withBasePath } from "@/lib/assets";
import { formatBRL } from "@/lib/catalog";

const PANEL = "bg-white shadow-[0_1px_2px_rgb(0_0_0/0.12)]";

export function CartDrawer() {
  const { items, isOpen, closeCart, subtotal, totalUnits, updateQuantity, removeItem } = useCart();
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    closeRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeCart();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, closeCart]);

  const pieces = `${totalUnits} ${totalUnits === 1 ? "peça" : "peças"}`;

  return (
    <div
      className={`fixed inset-0 z-50 flex justify-end duration-200 ${isOpen ? "visible bg-black/50 transition-[background-color]" : "invisible bg-black/0 transition-[background-color,visibility]"}`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="carrinho-titulo"
      inert={!isOpen}
      onClick={closeCart}
    >
      <div
        className={`premium-cart flex h-full w-full max-w-md flex-col bg-mk-ground shadow-[-8px_0_24px_-12px_rgb(0_0_0/0.4)] transition-transform ease-[var(--ease-glaze)] ${isOpen ? "translate-x-0 duration-300" : "translate-x-full duration-200"}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex h-14 shrink-0 items-center justify-between border-b border-mk-line bg-white pl-4 pr-2">
          <h2 id="carrinho-titulo" className="text-[18px] font-semibold text-mk-ink">
            Carrinho <span className="tabular-nums text-[14px] font-normal text-mk-soft">({pieces})</span>
          </h2>
          <button
            ref={closeRef}
            type="button"
            onClick={closeCart}
            aria-label="Fechar carrinho"
            className="flex h-11 w-11 items-center justify-center rounded-full text-mk-soft transition-colors hover:bg-mk-ground hover:text-mk-ink"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 space-y-2 overflow-y-auto py-2">
          <UnavailableNotice className="mx-2" />
          {items.length === 0 ? (
            <div className={`${PANEL} flex flex-col items-center px-6 py-8 text-center`}>
              <div className="flex h-14 w-14 items-center justify-center rounded-full bg-mk-action-tint text-cobalt-700">
                <ShoppingBag className="h-6 w-6" aria-hidden="true" />
              </div>
              <p className="mt-4 text-[18px] font-semibold text-mk-ink">Seu carrinho está vazio</p>
              <p className="mt-1 max-w-xs text-[14px] text-mk-soft">
                Escolha os produtos no catálogo e envie a lista pronta no WhatsApp da loja.
              </p>
              <Link
                href="/catalogo"
                onClick={closeCart}
                className="mt-5 inline-flex h-12 items-center rounded-[4px] bg-cobalt-700 px-6 text-[15px] font-semibold text-white transition-colors hover:bg-cobalt-800"
              >
                Ver o catálogo
              </Link>
              <ReorderLast />
            </div>
          ) : (
            <ul className={`${PANEL} divide-y divide-mk-line`} aria-label="Itens do pedido">
              {items.map((item) => (
                <li key={`${item.productId}-${item.variant}`} className="flex gap-3 px-4 py-3">
                  <Link
                    href={`/produto/${item.slug}`}
                    onClick={closeCart}
                    tabIndex={-1}
                    aria-hidden="true"
                    className="h-16 w-16 shrink-0 overflow-hidden rounded-[4px] border border-mk-line bg-white"
                  >
                    <img src={withBasePath(thumbOf(item.image))} alt="" width={64} height={64} className="h-full w-full object-cover" />
                  </Link>
                  <div className="min-w-0 flex-1">
                    <Link
                      href={`/produto/${item.slug}`}
                      onClick={closeCart}
                      className="line-clamp-2 text-[14px] leading-[18px] text-mk-ink hover:text-cobalt-700"
                    >
                      {item.name}
                    </Link>
                    <p className="mt-0.5 text-[13px] text-mk-soft">{item.variant}</p>
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
                      <div className="flex items-center gap-1">
                        <div className="inline-flex items-stretch rounded-[4px] border border-mk-soft/50 bg-white">
                          <button
                            type="button"
                            onClick={() => updateQuantity(item.productId, item.variant, item.quantity - 1)}
                            aria-label={`Diminuir quantidade de ${item.name}`}
                            className="flex h-11 w-11 items-center justify-center rounded-l-[4px] text-cobalt-700 transition-colors hover:bg-mk-action-tint"
                          >
                            <Minus className="h-4 w-4" aria-hidden="true" />
                          </button>
                          <span className="tabular-nums flex min-w-8 items-center justify-center text-[14px] font-semibold text-mk-ink">{item.quantity}</span>
                          <button
                            type="button"
                            onClick={() => updateQuantity(item.productId, item.variant, item.quantity + 1)}
                            aria-label={`Aumentar quantidade de ${item.name}`}
                            className="flex h-11 w-11 items-center justify-center rounded-r-[4px] text-cobalt-700 transition-colors hover:bg-mk-action-tint"
                          >
                            <Plus className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeItem(item.productId, item.variant)}
                          aria-label={`Excluir ${item.name}`}
                          className="inline-flex min-h-11 items-center rounded-[4px] px-2 text-[13px] font-semibold text-cobalt-700 hover:underline"
                        >
                          Excluir
                        </button>
                      </div>
                      <Price value={item.price * item.quantity} size="sm" />
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}

          {isOpen && <CartShelf />}
          <MinOrderCloser />
        </div>

        {items.length > 0 ? (
          <section
            aria-labelledby="resumo-carrinho"
            className="shrink-0 border-t border-mk-line bg-white px-4 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-3"
          >
            <h3 id="resumo-carrinho" className="text-[14px] font-semibold text-mk-ink">
              Resumo do pedido
            </h3>
            <div className="tabular-nums mt-1 flex items-baseline justify-between">
              <span className="text-[14px] text-mk-soft">Subtotal ({pieces})</span>
              <span className="text-[20px] font-semibold text-mk-ink">{formatBRL(subtotal)}</span>
            </div>
            <div className="mt-2">
              <TesseraMeter subtotal={subtotal} />
            </div>
            <div className="mt-3 grid gap-2">
              <Link
                href="/checkout"
                onClick={closeCart}
                className="flex h-12 items-center justify-center rounded-[4px] bg-cobalt-700 px-4 text-[15px] font-semibold text-white transition-colors hover:bg-cobalt-800 active:bg-cobalt-900"
              >
                Finalizar pedido
              </Link>
              <button
                type="button"
                onClick={closeCart}
                className="flex h-11 items-center justify-center rounded-[4px] bg-mk-action-tint px-4 text-[15px] font-semibold text-cobalt-700 transition-colors hover:bg-cobalt-100"
              >
                Continuar comprando
              </button>
            </div>
            <p className="mt-2 text-center text-[12px] text-mk-soft">Sem pagamento online: estoque e pagamento são confirmados no WhatsApp.</p>
          </section>
        ) : null}
      </div>
    </div>
  );
}
