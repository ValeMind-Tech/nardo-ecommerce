"use client";

import { useEffect } from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2, Minus, Plus, ShoppingBag, Trash2, X } from "lucide-react";
import { useCart } from "@/components/cart/CartProvider";
import { STORE } from "@/data/store";
import { withBasePath } from "@/lib/assets";
import { formatBRL } from "@/lib/catalog";

export function CartDrawer() {
  const { items, isOpen, closeCart, subtotal, totalUnits, updateQuantity, removeItem } = useCart();

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeCart();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, closeCart]);

  if (!isOpen) return null;

  const missingForMin = Math.max(0, STORE.wholesaleMinOrder - subtotal);
  const progressPct = Math.min(100, (subtotal / STORE.wholesaleMinOrder) * 100);
  const meetsMin = subtotal >= STORE.wholesaleMinOrder;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#0b1f4b]/55 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Carrinho de pedido"
      onClick={closeCart}
    >
      <div
        className="flex h-full w-full max-w-md flex-col bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#dce4f0] px-6 py-4">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="h-5 w-5 text-[#164bb8]" aria-hidden="true" />
            <h2 className="font-display text-2xl font-bold uppercase text-[#0b1f4b]">
              Seu Pedido
            </h2>
            <span className="tabular-nums rounded-full bg-[#e9f0fd] px-2.5 py-0.5 text-xs font-semibold text-[#164bb8]">
              {totalUnits} {totalUnits === 1 ? "peça" : "peças"}
            </span>
          </div>
          <button
            type="button"
            onClick={closeCart}
            aria-label="Fechar carrinho"
            className="flex h-10 w-10 items-center justify-center rounded-lg text-[#334155] transition hover:bg-[#eef2f8] hover:text-[#0b1f4b]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="border-b border-[#dce4f0] bg-[#f8fafc] px-6 py-3.5">
          <div className="flex items-center justify-between gap-2 text-sm">
            {meetsMin ? (
              <span className="flex items-center gap-1.5 font-semibold text-[#15803d]">
                <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                Pedido mínimo de atacado atingido
              </span>
            ) : (
              <span className="font-medium text-[#0b1f4b]">
                Faltam{" "}
                <strong className="tabular-nums font-bold text-[#164bb8]">
                  {formatBRL(missingForMin)}
                </strong>{" "}
                para o mínimo de atacado ({formatBRL(STORE.wholesaleMinOrder)})
              </span>
            )}
          </div>
          <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[#dce4f0]">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                meetsMin ? "bg-[#15803d]" : "bg-[#164bb8]"
              }`}
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-4">
          {items.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#e9f0fd] text-[#164bb8]">
                <ShoppingBag className="h-7 w-7" aria-hidden="true" />
              </div>
              <p className="mt-4 text-lg font-semibold text-[#0b1f4b]">
                Seu carrinho está vazio
              </p>
              <p className="mt-1 max-w-xs text-sm text-[#475569]">
                Adicione produtos do catálogo para montar sua lista e enviar o pedido direto no
                WhatsApp.
              </p>
              <Link
                href="/catalogo"
                onClick={closeCart}
                className="mt-6 inline-flex items-center gap-2 rounded-lg bg-[#164bb8] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#103a94]"
              >
                Explorar catálogo
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          ) : (
            <ul className="divide-y divide-[#dce4f0]">
              {items.map((item) => (
                <li
                  key={`${item.productId}-${item.variant}`}
                  className="flex gap-4 py-4 first:pt-1"
                >
                  <Link
                    href={`/produto/${item.slug}`}
                    onClick={closeCart}
                    className="h-20 w-20 shrink-0 overflow-hidden rounded-lg border border-[#dce4f0] bg-[#f3f5f9]"
                  >
                    <img
                      src={withBasePath(item.image)}
                      alt={item.name}
                      className="h-full w-full object-cover"
                    />
                  </Link>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <Link
                        href={`/produto/${item.slug}`}
                        onClick={closeCart}
                        className="line-clamp-2 text-sm font-semibold leading-snug text-[#0b1f4b] hover:text-[#164bb8]"
                      >
                        {item.name}
                      </Link>
                      <button
                        type="button"
                        onClick={() => removeItem(item.productId, item.variant)}
                        aria-label={`Remover ${item.name}`}
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-[#475569] transition hover:bg-[#fee2e2] hover:text-[#b91c1c]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                    <p className="mt-0.5 text-xs text-[#475569]">{item.variant}</p>
                    <div className="mt-3 flex items-center justify-between gap-2">
                      <div className="inline-flex items-center rounded-lg border border-[#c2d0e6] bg-white">
                        <button
                          type="button"
                          onClick={() =>
                            updateQuantity(item.productId, item.variant, item.quantity - 1)
                          }
                          aria-label="Diminuir quantidade"
                          className="flex h-8 w-8 items-center justify-center text-[#0b1f4b] transition hover:bg-[#eef2f8]"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="tabular-nums min-w-[2.25rem] text-center text-sm font-semibold text-[#0b1f4b]">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            updateQuantity(item.productId, item.variant, item.quantity + 1)
                          }
                          aria-label="Aumentar quantidade"
                          className="flex h-8 w-8 items-center justify-center text-[#0b1f4b] transition hover:bg-[#eef2f8]"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <span className="tabular-nums text-sm font-bold text-[#0b1f4b]">
                        {formatBRL(item.price * item.quantity)}
                      </span>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {items.length > 0 && (
          <div className="border-t border-[#dce4f0] bg-white px-6 py-4">
            <div className="flex items-baseline justify-between">
              <span className="text-sm font-medium text-[#334155]">Subtotal estimado</span>
              <span className="tabular-nums text-xl font-bold text-[#0b1f4b]">
                {formatBRL(subtotal)}
              </span>
            </div>
            <p className="mt-1 text-xs text-[#475569]">
              Sem pagamento online: você finaliza e confirma o estoque direto no WhatsApp.
            </p>
            <div className="mt-4 flex flex-col gap-2">
              <Link
                href="/checkout"
                onClick={closeCart}
                className="flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-[#15803d] px-4 text-sm font-semibold text-white transition hover:bg-[#166534]"
              >
                Finalizar pedido no WhatsApp
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <button
                type="button"
                onClick={closeCart}
                className="flex h-10 w-full items-center justify-center rounded-lg border border-[#c2d0e6] text-sm font-medium text-[#0b1f4b] transition hover:bg-[#eef2f8]"
              >
                Continuar escolhendo
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
