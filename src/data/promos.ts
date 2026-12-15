/** Cupons de exemplo. O desconto aparece no checkout e vai no pedido; a loja confirma no WhatsApp. */
import type { Promo } from "../lib/catalog-types.ts";

export type { Promo };

export const PROMOS: Promo[] = [
  { code: "BEMVINDO5", kind: "percent", percent: 5, label: "5% de desconto" },
  { code: "ATACADO20", kind: "fixed", amount: 20, minSubtotal: 300, label: "R$ 20 em pedidos a partir de R$ 300" },
];
