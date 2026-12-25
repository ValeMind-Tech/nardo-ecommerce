"use client";

import { useCart } from "@/components/cart/CartProvider";

/** Avisa quais itens salvos no carrinho não podem mais ser comprados e por isso saíram do total. */
export function UnavailableNotice({ className = "" }: { className?: string }) {
  const { unavailable, dismissUnavailable } = useCart();
  if (unavailable.length === 0) return null;
  return (
    <div role="status" className={`rounded-[4px] bg-brick-50 px-3 py-2.5 text-[13px] leading-5 text-brick-600 ${className}`}>
      <p className="break-words">
        Fora do pedido, sem estoque ou não vendido mais:{" "}
        <strong className="font-semibold">{unavailable.map((item) => item.name).join(", ")}</strong>
      </p>
      <button type="button" onClick={dismissUnavailable} className="min-h-11 font-semibold underline">
        Entendi, tirar do carrinho
      </button>
    </div>
  );
}
