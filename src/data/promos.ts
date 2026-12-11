/** Cupons de exemplo. O desconto aparece no checkout e vai no pedido; a loja confirma no WhatsApp. */
export type Promo = { code: string; label: string; minSubtotal?: number } & (
  | { kind: "percent"; percent: number }
  | { kind: "fixed"; amount: number }
);

export const PROMOS: Promo[] = [
  { code: "BEMVINDO5", kind: "percent", percent: 5, label: "5% de desconto" },
  { code: "ATACADO20", kind: "fixed", amount: 20, minSubtotal: 300, label: "R$ 20 em pedidos a partir de R$ 300" },
];
