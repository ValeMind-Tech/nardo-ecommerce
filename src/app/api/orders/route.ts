import { NextResponse } from "next/server";
import { z } from "zod";
import {
  deleteOrder,
  insertOrder,
  listProducts,
  listPromos,
  readPayments,
  readSettings,
  recordPaymentEvent,
  updateOrderPreference,
  type Order,
  type OrderItem,
  type PaymentFlow,
} from "@/lib/db";
import { applyMercadoPagoPayment, newOrderToken } from "@/lib/payments/service";
import { getMercadoPagoConfig, isMercadoPagoCardConfigured, isMercadoPagoConfigured } from "@/lib/payments/config";
import { createMercadoPagoPixPayment, createMercadoPagoPreference } from "@/lib/payments/mercadopago";
import { formatBRL } from "@/lib/catalog";
import { applyPromo } from "@/lib/promo";
import { siteUrlFromRequest } from "@/lib/site-url";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_ORDERS_PER_WINDOW = 12;
const WINDOW_MS = 10 * 60 * 1000;
const hits = new Map<string, number[]>();

function withinRateLimit(ip: string): boolean {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((time) => now - time < WINDOW_MS);
  recent.push(now);
  hits.set(ip, recent);
  if (hits.size > 5000) hits.clear();
  return recent.length <= MAX_ORDERS_PER_WINDOW;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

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
    email: z.string().trim().max(160).optional().default(""),
    city: z.string().trim().max(120).optional().default(""),
    address: z.string().trim().max(240).optional().default(""),
  }),
  fulfillment: z.enum(["retirada", "delivery", "envio"]),
  /** Forma preferida no pedido pelo WhatsApp; ignorada nos modos de pagamento online. */
  payment: z.string().trim().max(30).optional().default("A combinar"),
  /** whatsapp = pedido enviado para a loja; mercadopago = Checkout Pro; pix e card = transparente. */
  paymentMode: z.enum(["whatsapp", "mercadopago", "pix", "card"]).optional().default("whatsapp"),
  notes: z.string().trim().max(600).optional().default(""),
  couponCode: z.string().trim().max(30).optional().default(""),
});

const FLOW_LABEL: Record<PaymentFlow, string> = {
  checkout_pro: "Mercado Pago",
  pix: "Pix (online)",
  card: "Cartão (online)",
};

function genericOnlineError(mode: "mercadopago" | "pix" | "card"): string {
  if (mode === "pix") return "Não foi possível gerar o Pix agora. Tente novamente ou escolha outra forma de pagamento.";
  if (mode === "card") return "Não foi possível iniciar o pagamento com cartão. Tente novamente.";
  return "Não foi possível iniciar o pagamento no Mercado Pago. Tente novamente ou envie o pedido pelo WhatsApp.";
}

export async function POST(request: Request) {
  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "local";

  if (!withinRateLimit(ip)) {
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

  const mode = parsed.data.paymentMode;
  const online = mode !== "whatsapp";

  if (online) {
    const config = getMercadoPagoConfig();
    const settings = readPayments();
    if (!settings.onlineEnabled || !isMercadoPagoConfigured(config)) {
      return NextResponse.json(
        { ok: false, error: "Pagamento online indisponível no momento. Envie o pedido pelo WhatsApp." },
        { status: 400 },
      );
    }
    if (mode === "card" && !isMercadoPagoCardConfigured(config)) {
      return NextResponse.json(
        { ok: false, error: "Pagamento com cartão indisponível no momento. Escolha Pix, Mercado Pago ou WhatsApp." },
        { status: 400 },
      );
    }
  }

  const email = parsed.data.customer.email.trim();
  if (online && !EMAIL_PATTERN.test(email)) {
    return NextResponse.json(
      { ok: false, error: "Informe um e-mail válido para o pagamento online (ele aparece no comprovante)." },
      { status: 400 },
    );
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
  if (online) {
    const minimum = readSettings().store.wholesaleMinOrder;
    if (minimum > 0 && subtotal < minimum) {
      return NextResponse.json(
        {
          ok: false,
          error: `O pedido mínimo para pagamento online é ${formatBRL(minimum)}. Complete o carrinho ou escolha pagar combinando pelo WhatsApp.`,
        },
        { status: 400 },
      );
    }
  }
  const coupon = applyPromo(parsed.data.couponCode, subtotal, listPromos(true));
  const discount = coupon.status === "applied" ? coupon.discount : 0;
  const total = Math.round((subtotal - discount) * 100) / 100;
  if (online && total <= 0) {
    return NextResponse.json(
      { ok: false, error: "O total do pedido precisa ser maior que zero para pagar online." },
      { status: 400 },
    );
  }

  const id = `ped-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  const publicToken = online ? newOrderToken() : undefined;
  const paymentFlow: PaymentFlow | undefined =
    mode === "mercadopago" ? "checkout_pro" : mode === "pix" ? "pix" : mode === "card" ? "card" : undefined;

  const order: Order = {
    id,
    createdAt: new Date().toISOString(),
    customerName: parsed.data.customer.name,
    customerPhone: parsed.data.customer.phone,
    ...(email ? { customerEmail: email } : {}),
    city: parsed.data.customer.city,
    address: parsed.data.customer.address,
    fulfillment: parsed.data.fulfillment,
    payment: paymentFlow ? FLOW_LABEL[paymentFlow] : parsed.data.payment || "A combinar",
    notes: parsed.data.notes,
    ...(coupon.status === "applied" ? { couponCode: coupon.promo.code } : {}),
    discount,
    subtotal,
    total,
    status: "novo",
    items,
    ...(paymentFlow
      ? {
          paymentFlow,
          paymentStatus: "pendente" as const,
          publicToken,
        }
      : {}),
  };

  try {
    insertOrder(order);
  } catch {
    return NextResponse.json({ ok: false, error: "Não foi possível registrar o pedido." }, { status: 500 });
  }

  if (!online || !paymentFlow || !publicToken) {
    return NextResponse.json({ ok: true, id });
  }

  const config = getMercadoPagoConfig();
  const siteUrl = siteUrlFromRequest(request);
  const returnUrl = `/pedido/${encodeURIComponent(id)}?token=${encodeURIComponent(publicToken)}`;

  if (paymentFlow === "card") {
    // O cartão é tokenizado e pago na página do pedido (Brick do Mercado Pago).
    return NextResponse.json({ ok: true, id, token: publicToken, redirectUrl: `${returnUrl}#pagar` });
  }

  if (paymentFlow === "pix") {
    try {
      const payment = await createMercadoPagoPixPayment({ id, total, customerEmail: email }, siteUrl, config);
      const applied = applyMercadoPagoPayment(order, payment, { source: "process", eventType: "criacao-pix" });
      if (applied.outcome === "divergencia") {
        return NextResponse.json({ ok: false, error: genericOnlineError("pix") }, { status: 502 });
      }
      return NextResponse.json({ ok: true, id, token: publicToken, redirectUrl: returnUrl });
    } catch (error) {
      recordPaymentEvent({
        orderId: id,
        eventType: "criacao-pix",
        outcome: "erro",
        message: error instanceof Error ? error.message : "Erro ao criar pagamento Pix.",
      });
      try {
        deleteOrder(id);
      } catch {
        // Se a limpeza falhar, o pedido fica registrado como pendente para o painel.
      }
      return NextResponse.json({ ok: false, error: genericOnlineError("pix") }, { status: 502 });
    }
  }

  // Checkout Pro: cria a preferência e devolve o link seguro do Mercado Pago.
  try {
    const preference = await createMercadoPagoPreference(
      { id, publicToken, items, total },
      siteUrl,
      config,
    );
    updateOrderPreference(id, preference.preferenceId, preference.initPoint);
    return NextResponse.json({ ok: true, id, token: publicToken, preferenceId: preference.preferenceId, redirectUrl: preference.initPoint });
  } catch (error) {
    recordPaymentEvent({
      orderId: id,
      eventType: "criacao-preferencia",
      outcome: "erro",
      message: error instanceof Error ? error.message : "Erro ao criar preferência do Checkout Pro.",
    });
    try {
      deleteOrder(id);
    } catch {
      // Se a limpeza falhar, o pedido fica registrado como pendente para o painel.
    }
    return NextResponse.json({ ok: false, error: genericOnlineError("mercadopago") }, { status: 502 });
  }
}
