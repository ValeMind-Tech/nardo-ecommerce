import type { Promo } from "./catalog-types";

export type { Promo };

export type PromoResult =
  | { status: "empty" }
  | { status: "unknown"; code: string }
  | { status: "below-min"; promo: Promo; missing: number }
  | { status: "applied"; promo: Promo; discount: number; total: number };

const normalize = (raw: string) => raw.replace(/\s+/g, "").toUpperCase();

/** Conta em centavos inteiros: o desconto nunca passa do subtotal nem deixa fração de centavo. */
export function applyPromo(raw: string, subtotal: number, promos: readonly Promo[]): PromoResult {
  const code = normalize(raw);
  if (!code) return { status: "empty" };
  const promo = promos.find((p) => p.code === code);
  if (!promo) return { status: "unknown", code };

  const subtotalCents = Math.round(subtotal * 100);
  const minCents = Math.round((promo.minSubtotal ?? 0) * 100);
  if (subtotalCents < minCents) return { status: "below-min", promo, missing: (minCents - subtotalCents) / 100 };

  const wanted = promo.kind === "percent" ? Math.round((subtotalCents * promo.percent) / 100) : Math.round(promo.amount * 100);
  const discountCents = Math.min(wanted, subtotalCents);
  return { status: "applied", promo, discount: discountCents / 100, total: (subtotalCents - discountCents) / 100 };
}
