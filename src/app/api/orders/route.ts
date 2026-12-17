import { NextResponse } from "next/server";
import { z } from "zod";
import { withinWindowLimit } from "@/lib/admin-security";
import { clientIp } from "@/lib/client-ip";
import { insertOrder, listProducts, listPromos, type Order, type OrderItem } from "@/lib/db";
import { applyPromo } from "@/lib/promo";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// O IP pode ser compartilhado por muitos visitantes (proxy da hospedagem): o teto por IP é folgado,
// só contra abuso em massa. O limite que protege de verdade é o por telefone.
const MAX_ORDERS_PER_IP = 60;
const IP_WINDOW_MS = 10 * 60 * 1000;
const MAX_ORDERS_PER_PHONE = 6;
const PHONE_WINDOW_MS = 30 * 60 * 1000;

const payloadSchema = z.object({
  items: z
    .array(
      z.object({
        productId: z.string().min(1).max(64),
        variant: z.string().max(80).optional().default("Padrão"),
        quantity: z.number().int().min(1).max(999),
      }),
    )
    .min(1)
    .max(60),
  customer: z.object({
    name: z.string().trim().min(2, "Informe o nome.").max(120),
    phone: z.string().trim().min(8, "Informe o WhatsApp.").max(30),
    city: z.string().trim().max(120).optional().default(""),
    address: z.string().trim().max(240).optional().default(""),
  }),
  fulfillment: z.enum(["retirada", "delivery", "envio"]),
  payment: z.string().trim().max(30).optional().default("A combinar"),
  notes: z.string().trim().max(600).optional().default(""),
  couponCode: z.string().trim().max(30).optional().default(""),
});

export async function POST(request: Request) {
  const ip = clientIp(request.headers);

  if (!withinWindowLimit(`orders:ip:${ip}`, MAX_ORDERS_PER_IP, IP_WINDOW_MS)) {
    return NextResponse.json({ ok: false, error: "Muitos pedidos seguidos. Aguarde alguns minutos." }, { status: 429 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Pedido inválido." }, { status: 400 });
  }

  const parsed = payloadSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: parsed.error.issues[0].message }, { status: 400 });
  }

  const phoneDigits = parsed.data.customer.phone.replace(/\D/g, "");
  if (phoneDigits && !withinWindowLimit(`orders:phone:${phoneDigits}`, MAX_ORDERS_PER_PHONE, PHONE_WINDOW_MS)) {
    return NextResponse.json({ ok: false, error: "Muitos pedidos seguidos. Aguarde alguns minutos." }, { status: 429 });
  }

  const products = new Map(listProducts().map((product) => [product.id, product]));
  const merged = new Map<string, { productId: string; name: string; variant: string; quantity: number; unitPrice: number }>();

  for (const line of parsed.data.items) {
    const product = products.get(line.productId);
    if (!product) continue;
    const variant = product.variants.includes(line.variant) ? line.variant : (product.variants[0] ?? "Padrão");
    const key = `${product.id}:${variant}`;
    const current = merged.get(key);
    if (current) {
      current.quantity = Math.min(999, current.quantity + line.quantity);
      continue;
    }
    merged.set(key, {
      productId: product.id,
      name: product.name,
      variant,
      quantity: Math.min(999, line.quantity),
      unitPrice: product.price,
    });
  }

  const items: OrderItem[] = [...merged.values()].map((line) => ({
    ...line,
    lineTotal: Math.round(line.unitPrice * line.quantity * 100) / 100,
  }));
  if (!items.length) {
    return NextResponse.json({ ok: false, error: "Nenhum item válido no pedido." }, { status: 400 });
  }

  const subtotal = Math.round(items.reduce((sum, item) => sum + item.lineTotal, 0) * 100) / 100;
  const coupon = applyPromo(parsed.data.couponCode, subtotal, listPromos(true));
  const discount = coupon.status === "applied" ? coupon.discount : 0;
  const total = Math.round((subtotal - discount) * 100) / 100;

  const id = `ped-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  const order: Order = {
    id,
    createdAt: new Date().toISOString(),
    customerName: parsed.data.customer.name,
    customerPhone: parsed.data.customer.phone,
    city: parsed.data.customer.city,
    address: parsed.data.customer.address,
    fulfillment: parsed.data.fulfillment,
    payment: parsed.data.payment || "A combinar",
    notes: parsed.data.notes,
    ...(coupon.status === "applied" ? { couponCode: coupon.promo.code } : {}),
    discount,
    subtotal,
    total,
    status: "novo",
    items,
  };

  try {
    insertOrder(order);
  } catch {
    return NextResponse.json({ ok: false, error: "Não foi possível registrar o pedido." }, { status: 500 });
  }

  return NextResponse.json({ ok: true, id });
}
