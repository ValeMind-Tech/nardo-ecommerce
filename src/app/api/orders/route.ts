import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { withinWindowLimit } from "@/lib/admin-security";
import { clientIp } from "@/lib/client-ip";
import { addressCity, addressLine, getAddress } from "@/lib/customer-addresses";
import { customerForOrder } from "@/lib/customer-orders";
import { customerCookieName } from "@/lib/customer-http";
import { normalizePhone } from "@/lib/phone";
import {
  deleteOrder,
  findRecentOrders,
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

// O IP pode ser compartilhado por muitos visitantes (proxy da hospedagem): os tetos por IP são folgados,
// só contra abuso em massa. O limite que protege de verdade é o por telefone.
// Pedidos válidos e requisições inválidas têm baldes separados: lixo não consome a cota de clientes de verdade.
const MAX_INVALID_PER_IP = 300;
const MAX_ORDERS_PER_IP = 60;
const IP_WINDOW_MS = 10 * 60 * 1000;
const MAX_ORDERS_PER_PHONE = 6;
const PHONE_WINDOW_MS = 30 * 60 * 1000;
const REPEAT_WINDOW_MS = 10 * 60 * 1000;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const payloadSchema = z.object({
  items: z
    .array(
      z.object({
        productId: z.string().min(1).max(64),
        variant: z.string().max(80).optional().default("Padrão"),
        quantity: z.number().int().min(1).max(999),
        /** Preço que o cliente está vendo, para conferir com o da loja. */
        price: z.number().optional(),
      }),
    )
    .min(1)
    .max(200, "O pedido passa de 200 itens diferentes. Divida em dois pedidos."),
  customer: z.object({
    name: z.string().trim().min(2, "Informe o nome.").max(120),
    phone: z
      .string()
      .trim()
      .max(30)
      .refine((value) => normalizePhone(value) !== null, "Informe o WhatsApp com DDD (10 ou 11 números)."),
    email: z.string().trim().max(160).optional().default(""),
    city: z.string().trim().max(120).optional().default(""),
    address: z.string().trim().max(700).optional().default(""),
  }),
  fulfillment: z.enum(["retirada", "delivery", "envio"]),
  /** Forma preferida no pedido pelo WhatsApp; ignorada nos modos de pagamento online. */
  payment: z.string().trim().max(30).optional().default("A combinar"),
  /** whatsapp = pedido enviado para a loja; mercadopago = Checkout Pro; pix e card = transparente. */
  paymentMode: z.enum(["whatsapp", "mercadopago", "pix", "card"]).optional().default("whatsapp"),
  notes: z.string().trim().max(600).optional().default(""),
  couponCode: z.string().trim().max(30).optional().default(""),
  // Só vale para cliente logado: preenche endereço e cidade com um endereço salvo dele.
  addressId: z.string().max(64).optional(),
  requireCustomer: z.boolean().optional(),
  /** Total que o cliente está vendo. Se não bater com o da loja, o pedido volta para ele conferir. */
  expectedTotal: z.number().optional(),
});

const cents = (value: number) => Math.round(value * 100);
const PRICE_CHANGED = "O preço ou o cupom mudou. Confira o total atualizado e envie de novo.";

const FLOW_LABEL: Record<PaymentFlow, string> = {
  checkout_pro: "Mercado Pago",
  pix: "Pix (online)",
  card: "Cartão (online)",
};

/** Mesmo cliente (com o telefone escrito de qualquer jeito), mesma entrega e mesmos itens. */
function sameOrder(a: Order, b: Order): boolean {
  const key = ({ customerName, customerPhone, city, address, fulfillment, payment, notes, couponCode, total, items }: Order) =>
    JSON.stringify([
      customerName, normalizePhone(customerPhone), city, address, fulfillment, payment, notes, couponCode ?? "", cents(total),
      items.map((item) => `${item.productId}|${item.variant}|${item.quantity}|${cents(item.unitPrice)}`).sort(),
    ]);
  return key(a) === key(b);
}

function genericOnlineError(mode: "mercadopago" | "pix" | "card"): string {
  if (mode === "pix") return "Não foi possível gerar o Pix agora. Tente novamente ou escolha outra forma de pagamento.";
  if (mode === "card") return "Não foi possível iniciar o pagamento com cartão. Tente novamente.";
  return "Não foi possível iniciar o pagamento no Mercado Pago. Tente novamente ou envie o pedido pelo WhatsApp.";
}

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

  // 409: o catálogo mudou depois que o cliente abriu a página. Ele recarrega os dados e confere antes de enviar.
  const changed = (error: string) => NextResponse.json({ ok: false, error }, { status: 409 });
  const products = new Map(listProducts().map((product) => [product.id, product]));
  const merged = new Map<string, { productId: string; name: string; variant: string; quantity: number; unitPrice: number }>();

  for (const line of parsed.data.items) {
    const product = products.get(line.productId);
    const variants = product?.variants.length ? product.variants : ["Padrão"];
    if (!product?.inStock || !variants.includes(line.variant)) {
      return changed("Um item do carrinho saiu da loja ou ficou sem estoque. Confira o pedido atualizado e envie de novo.");
    }
    if (line.price !== undefined && cents(line.price) !== cents(product.price)) return changed(PRICE_CHANGED);
    const variant = line.variant;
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
  if (parsed.data.expectedTotal !== undefined && cents(parsed.data.expectedTotal) !== cents(total)) {
    return changed(PRICE_CHANGED);
  }
  if (online && total <= 0) {
    return NextResponse.json(
      { ok: false, error: "O total do pedido precisa ser maior que zero para pagar online." },
      { status: 400 },
    );
  }

  // Cliente logado: o pedido fica ligado à conta (id vindo só da sessão). Convidado segue como sempre.
  const address = saved ? addressLine(saved) : parsed.data.customer.address;
  const city = saved ? addressCity(saved) : parsed.data.customer.city;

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
    city,
    address,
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

  // Resposta perdida ou página recarregada: o cliente envia de novo o mesmo pedido e ele não pode entrar duas vezes.
  if (!online) {
    const repeated = findRecentOrders(new Date(Date.now() - REPEAT_WINDOW_MS).toISOString()).find(
      (previous) => previous.status !== "cancelado" && !previous.paymentFlow && sameOrder(previous, order),
    );
    if (repeated) return NextResponse.json({ ok: true, id: repeated.id });
  }

  try {
    insertOrder(order, customerId);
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
