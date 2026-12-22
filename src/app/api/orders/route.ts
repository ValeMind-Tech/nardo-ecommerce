import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { withinWindowLimit } from "@/lib/admin-security";
import { clientIp } from "@/lib/client-ip";
import { addressCity, addressLine, getAddress } from "@/lib/customer-addresses";
import { customerForOrder } from "@/lib/customer-orders";
import { customerCookieName } from "@/lib/customer-http";
import { normalizePhone } from "@/lib/phone";
import { insertOrder, listProducts, listPromos, type Order, type OrderItem } from "@/lib/db";
import { applyPromo } from "@/lib/promo";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// O IP pode ser compartilhado por muitos visitantes (proxy da hospedagem): os tetos por IP são folgados,
// só contra abuso em massa. O limite que protege de verdade é o por telefone.
// Pedidos válidos e requisições inválidas têm baldes separados: lixo não consome a cota de clientes de verdade.
const MAX_INVALID_PER_IP = 300;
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
    phone: z
      .string()
      .trim()
      .max(30)
      .refine((value) => normalizePhone(value) !== null, "Informe o WhatsApp com DDD (10 ou 11 números)."),
    city: z.string().trim().max(120).optional().default(""),
    address: z.string().trim().max(240).optional().default(""),
  }),
  fulfillment: z.enum(["retirada", "delivery", "envio"]),
  payment: z.string().trim().max(30).optional().default("A combinar"),
  notes: z.string().trim().max(600).optional().default(""),
  couponCode: z.string().trim().max(30).optional().default(""),
  // Só vale para cliente logado: preenche endereço e cidade com um endereço salvo dele.
  addressId: z.string().max(64).optional(),
  requireCustomer: z.boolean().optional(),
});

export async function POST(request: NextRequest) {
  const ip = clientIp(request.headers);

  const tooMany = () =>
    NextResponse.json({ ok: false, error: "Muitos pedidos seguidos. Aguarde alguns minutos." }, { status: 429 });
  // Requisição inválida: responde 400 e só conta no balde de inválidas (que nunca bloqueia pedidos válidos).
  const invalid = (error: string) =>
    withinWindowLimit(`orders-invalid:ip:${ip}`, MAX_INVALID_PER_IP, IP_WINDOW_MS)
      ? NextResponse.json({ ok: false, error }, { status: 400 })
      : tooMany();

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return invalid("Pedido inválido.");
  }

  const parsed = payloadSchema.safeParse(body);
  if (!parsed.success) return invalid(parsed.error.issues[0].message);

  const customerId = customerForOrder(request.cookies.get(customerCookieName())?.value, request.headers.get("origin"));
  if (parsed.data.requireCustomer && !customerId) {
    return NextResponse.json({ ok: false, error: "Entre novamente para registrar o pedido na sua conta." }, { status: 401 });
  }
  const saved = customerId && parsed.data.fulfillment !== "retirada" && parsed.data.addressId
    ? getAddress(customerId, parsed.data.addressId)
    : null;
  if (customerId && parsed.data.fulfillment !== "retirada" && parsed.data.addressId && !saved) {
    return NextResponse.json({ ok: false, error: "Escolha outro endereço ou informe o endereço de entrega." }, { status: 409 });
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
  if (!items.length) return invalid("Nenhum item válido no pedido.");

  // Só pedidos completos e válidos chegam aqui e gastam as cotas por IP e por telefone.
  const phoneKey = normalizePhone(parsed.data.customer.phone) as string;
  if (
    !withinWindowLimit(`orders:ip:${ip}`, MAX_ORDERS_PER_IP, IP_WINDOW_MS) ||
    !withinWindowLimit(`orders:phone:${phoneKey}`, MAX_ORDERS_PER_PHONE, PHONE_WINDOW_MS)
  ) {
    return tooMany();
  }

  const subtotal = Math.round(items.reduce((sum, item) => sum + item.lineTotal, 0) * 100) / 100;
  const coupon = applyPromo(parsed.data.couponCode, subtotal, listPromos(true));
  const discount = coupon.status === "applied" ? coupon.discount : 0;
  const total = Math.round((subtotal - discount) * 100) / 100;

  // Cliente logado: o pedido fica ligado à conta (id vindo só da sessão). Convidado segue como sempre.
  const address = saved ? addressLine(saved) : parsed.data.customer.address;
  const city = saved ? addressCity(saved) : parsed.data.customer.city;

  const id = `ped-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  const order: Order = {
    id,
    createdAt: new Date().toISOString(),
    customerName: parsed.data.customer.name,
    customerPhone: parsed.data.customer.phone,
    city,
    address,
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
    insertOrder(order, customerId);
  } catch {
    return NextResponse.json({ ok: false, error: "Não foi possível registrar o pedido." }, { status: 500 });
  }

  return NextResponse.json({ ok: true, id });
}
