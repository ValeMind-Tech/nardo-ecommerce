import { z } from "zod";
import { validateCustomerSession } from "./customer-auth.ts";
import { allowedOrigin, customerAreaEnabled } from "./customer-guard.ts";
import { getDb, type FulfillmentKind, type OrderStatus, type PaymentStatus } from "./db.ts";

export const STATUS_LABELS: Record<OrderStatus, string> = {
  novo: "Recebido",
  concluido: "Concluído",
  cancelado: "Cancelado",
};

export const pageQuerySchema = z.object({
  page: z.coerce.number().int().min(1).max(10_000).optional().default(1),
  pageSize: z.coerce.number().int().min(1).max(50).optional().default(10),
});

export interface OrderSummary {
  id: string;
  createdAt: string;
  status: OrderStatus;
  statusLabel: string;
  paymentStatus?: PaymentStatus;
  total: number;
  itemCount: number;
}

export interface OrderDetail extends OrderSummary {
  fulfillment: FulfillmentKind;
  payment: string;
  city: string;
  address: string;
  notes: string;
  couponCode: string | null;
  discount: number;
  subtotal: number;
  items: Array<{ productId: string; name: string; variant: string; quantity: number; unitPrice: number; lineTotal: number }>;
}

interface SummaryRow {
  id: string;
  created_at: string;
  status: OrderStatus;
  total: number;
  item_count: number | null;
  payment_status: PaymentStatus | null;
}

function toSummary(row: SummaryRow): OrderSummary {
  return {
    id: row.id,
    createdAt: row.created_at,
    status: row.status,
    statusLabel: STATUS_LABELS[row.status] ?? row.status,
    ...(row.payment_status ? { paymentStatus: row.payment_status } : {}),
    total: row.total,
    itemCount: row.item_count ?? 0,
  };
}

/** Só pedidos ligados a este cliente. Mais recentes primeiro. */
export function listCustomerOrders(customerId: string, page = 1, pageSize = 10) {
  const db = getDb();
  const total = (db.prepare("SELECT COUNT(*) AS c FROM orders WHERE customer_id = ?").get(customerId) as { c: number }).c;
  const rows = db
    .prepare(
      `SELECT o.id, o.created_at, o.status, o.total, o.payment_status,
              (SELECT SUM(quantity) FROM order_items i WHERE i.order_id = o.id) AS item_count
         FROM orders o
        WHERE o.customer_id = ?
        ORDER BY o.created_at DESC, o.id DESC
        LIMIT ? OFFSET ?`,
    )
    .all(customerId, pageSize, (page - 1) * pageSize) as SummaryRow[];
  return { orders: rows.map(toSummary), page, pageSize, total, totalPages: Math.max(1, Math.ceil(total / pageSize)) };
}

/** Pedido de convidado, de outro cliente ou inexistente: todos viram null (404 igual). */
export function getCustomerOrder(customerId: string, id: string): OrderDetail | null {
  if (typeof id !== "string" || id.length > 64) return null;
  const db = getDb();
  const row = db
    .prepare(
      `SELECT o.*, (SELECT SUM(quantity) FROM order_items i WHERE i.order_id = o.id) AS item_count
         FROM orders o WHERE o.id = ? AND o.customer_id = ?`,
    )
    .get(id, customerId) as
    | (SummaryRow & { fulfillment: FulfillmentKind; payment: string; city: string; address: string; notes: string; coupon_code: string | null; discount: number; subtotal: number })
    | undefined;
  if (!row) return null;
  const items = db
    .prepare("SELECT product_id, product_name, variant, quantity, unit_price FROM order_items WHERE order_id = ? ORDER BY product_name, variant")
    .all(id) as Array<{ product_id: string; product_name: string; variant: string; quantity: number; unit_price: number }>;
  return {
    ...toSummary(row),
    fulfillment: row.fulfillment,
    payment: row.payment,
    city: row.city,
    address: row.address,
    notes: row.notes,
    couponCode: row.coupon_code,
    discount: row.discount,
    subtotal: row.subtotal,
    items: items.map((item) => ({
      productId: item.product_id,
      name: item.product_name,
      variant: item.variant,
      quantity: item.quantity,
      unitPrice: item.unit_price,
      lineTotal: Math.round(item.unit_price * item.quantity * 100) / 100,
    })),
  };
}

/**
 * Decide se um pedido novo fica ligado a um cliente. O cliente vem só da sessão (cookie),
 * nunca do corpo. Sem a área ligada, sem sessão válida ou com Origin de outro site, vale como convidado.
 */
export function customerForOrder(
  sessionToken: string | undefined,
  origin: string | null,
  env: Record<string, string | undefined> = process.env,
): string | null {
  if (!customerAreaEnabled(env) || !sessionToken) return null;
  if (!origin || origin !== allowedOrigin()) return null;
  return validateCustomerSession(sessionToken)?.id ?? null;
}
