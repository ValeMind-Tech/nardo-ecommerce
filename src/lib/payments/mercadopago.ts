import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import type { Order, OrderItem } from "../db.ts";
import { getMercadoPagoConfig, isMercadoPagoConfigured, type MercadoPagoConfig } from "./config.ts";
import { describeMercadoPagoMethod, mapMercadoPagoStatus, type PaymentStatus } from "./status.ts";

export interface PreferenceItem {
  id: string;
  title: string;
  quantity: number;
  currency_id: "BRL";
  unit_price: number;
}

/**
 * Monta os itens da preferência do Checkout Pro garantindo que a soma bata exatamente com o total do pedido.
 * Quando há cupom, o desconto é rateado entre as linhas em centavos; sobras de arredondamento viram um item de ajuste.
 */
export function buildPreferenceItems(order: { items: OrderItem[]; total: number }): PreferenceItem[] {
  const totalCents = Math.round(order.total * 100);
  if (totalCents <= 0 || order.items.length === 0) return [];

  const lines = order.items.map((item) => ({
    item,
    cents: Math.max(0, Math.round(item.lineTotal * 100)),
  }));
  const subtotalCents = lines.reduce((sum, line) => sum + line.cents, 0);
  if (subtotalCents <= 0) {
    return [{ id: "ajuste", title: "Pedido Nardo e Vera", quantity: 1, currency_id: "BRL", unit_price: totalCents / 100 }];
  }

  // Rateio proporcional ao valor de cada linha, com método do maior resto para fechar o total em centavos.
  const exact = lines.map((line) => (line.cents * totalCents) / subtotalCents);
  const allocated = exact.map((value) => Math.floor(value));
  let remaining = totalCents - allocated.reduce((sum, value) => sum + value, 0);
  if (remaining > 0) {
    const orderByRemainder = exact
      .map((value, index) => ({ index, fraction: value - Math.floor(value) }))
      .sort((a, b) => b.fraction - a.fraction || a.index - b.index);
    for (let step = 0; step < remaining; step += 1) {
      allocated[orderByRemainder[step % orderByRemainder.length].index] += 1;
    }
  } else if (remaining < 0) {
    // Caso raro de arredondamento para cima: devolve os centavos excedentes das maiores linhas.
    const orderByRemainder = exact
      .map((value, index) => ({ index, fraction: value - Math.floor(value) }))
      .sort((a, b) => a.fraction - b.fraction || b.index - a.index);
    for (let step = 0; remaining < 0; step += 1) {
      const target = orderByRemainder[step % orderByRemainder.length].index;
      if (allocated[target] > 0) {
        allocated[target] -= 1;
        remaining += 1;
      }
    }
  }

  const items: PreferenceItem[] = [];
  let adjustmentCents = 0;
  lines.forEach((line, index) => {
    const quantity = Math.max(1, line.item.quantity);
    const unitCents = Math.floor(allocated[index] / quantity);
    adjustmentCents += allocated[index] - unitCents * quantity;
    if (unitCents <= 0) return;
    const variant = line.item.variant && line.item.variant !== "Padrão" ? ` — ${line.item.variant}` : "";
    const title = `${line.item.name}${variant}`.slice(0, 240);
    items.push({
      id: `${line.item.productId}-${index + 1}`,
      title,
      quantity,
      currency_id: "BRL",
      unit_price: unitCents / 100,
    });
  });

  if (adjustmentCents > 0) {
    items.push({
      id: "ajuste",
      title: "Ajuste de arredondamento do pedido",
      quantity: 1,
      currency_id: "BRL",
      unit_price: adjustmentCents / 100,
    });
  }
  return items;
}

export interface MercadoPagoPreference {
  id: string;
  init_point?: string;
  sandbox_init_point?: string;
}

export interface PreferenceOrderInput {
  id: string;
  publicToken?: string;
  items: OrderItem[];
  total: number;
}

function cleanSiteUrl(url: string): string {
  return url.replace(/\/+$/, "");
}

async function readJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

function mercadoPagoError(data: unknown, status: number): string {
  const record = (data ?? {}) as Record<string, unknown>;
  const message = typeof record.message === "string" ? record.message : typeof record.error === "string" ? record.error : "";
  const cause = Array.isArray(record.cause)
    ? (record.cause as Array<Record<string, unknown>>)
        .map((entry) => (typeof entry?.description === "string" ? entry.description : ""))
        .filter(Boolean)
        .join("; ")
    : "";
  const detail = [message, cause].filter(Boolean).join(" — ") || "erro inesperado";
  return `Mercado Pago (${status}): ${detail}`;
}

/** Cria a preferência do Checkout Pro e devolve o link para onde o cliente deve ser redirecionado. */
export async function createMercadoPagoPreference(
  order: PreferenceOrderInput,
  siteUrl: string,
  config: MercadoPagoConfig = getMercadoPagoConfig(),
): Promise<{ preferenceId: string; initPoint: string }> {
  if (!isMercadoPagoConfigured(config)) throw new Error("Mercado Pago não está configurado neste servidor.");
  const base = cleanSiteUrl(siteUrl);
  const items = buildPreferenceItems(order);
  if (!items.length) throw new Error("Pedido sem itens para pagar.");
  const returnUrl = `${base}/pedido/${encodeURIComponent(order.id)}?token=${encodeURIComponent(order.publicToken ?? "")}`;

  const response = await fetch(`${config.apiBase}/checkout/preferences`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${config.accessToken}`,
      "Content-Type": "application/json",
      "X-Idempotency-Key": `pref-${order.id}`,
    },
    body: JSON.stringify({
      items,
      external_reference: order.id,
      statement_descriptor: "NARDO E VERA",
      back_urls: { success: returnUrl, pending: returnUrl, failure: returnUrl },
      // O Mercado Pago só aceita auto_return com retorno HTTPS.
      ...(returnUrl.startsWith("https://") ? { auto_return: "approved" } : {}),
      notification_url: `${base}/api/payments/mercadopago/webhook`,
      metadata: { order_id: order.id },
    }),
    cache: "no-store",
  });
  const data = await readJson(response);
  if (!response.ok) throw new Error(mercadoPagoError(data, response.status));
  const preference = (data ?? {}) as MercadoPagoPreference;
  // O Mercado Pago descontinuou o sandbox_init_point: testes e produção usam sempre init_point
  // (o ambiente é definido pelas credenciais, não pela URL).
  const initPoint = preference.init_point || preference.sandbox_init_point;
  if (!preference.id || !initPoint) throw new Error("Mercado Pago não retornou o link de pagamento.");
  return { preferenceId: String(preference.id), initPoint };
}

export interface MercadoPagoPixData {
  qr_code?: string;
  qr_code_base64?: string;
  ticket_url?: string;
}

export interface MercadoPagoPayment {
  id: number | string;
  status?: string;
  status_detail?: string;
  external_reference?: string | null;
  transaction_amount?: number;
  currency_id?: string;
  payment_method_id?: string;
  payment_type_id?: string;
  date_approved?: string | null;
  point_of_interaction?: {
    transaction_data?: MercadoPagoPixData;
  };
}

function paymentFromResponse(data: unknown, status: number): MercadoPagoPayment {
  if (!data || typeof data !== "object") {
    throw new Error(status >= 400 ? mercadoPagoError(data, status) : "Resposta inválida do Mercado Pago.");
  }
  return data as MercadoPagoPayment;
}

export async function getMercadoPagoPayment(
  paymentId: string,
  config: MercadoPagoConfig = getMercadoPagoConfig(),
): Promise<MercadoPagoPayment> {
  if (!isMercadoPagoConfigured(config)) throw new Error("Mercado Pago não está configurado neste servidor.");
  const response = await fetch(`${config.apiBase}/v1/payments/${encodeURIComponent(paymentId)}`, {
    headers: { Authorization: `Bearer ${config.accessToken}` },
    cache: "no-store",
  });
  const data = await readJson(response);
  if (!response.ok) throw new Error(mercadoPagoError(data, response.status));
  if (!data || typeof data !== "object") throw new Error("Resposta inválida do Mercado Pago.");
  return data as MercadoPagoPayment;
}

/** Busca os pagamentos já criados para um pedido (usado para conciliar o Checkout Pro sem depender só do webhook). */
export async function searchMercadoPagoPayments(
  externalReference: string,
  config: MercadoPagoConfig = getMercadoPagoConfig(),
): Promise<MercadoPagoPayment[]> {
  if (!isMercadoPagoConfigured(config)) return [];
  const query = new URLSearchParams({
    external_reference: externalReference,
    sort: "date_created",
    criteria: "desc",
  });
  const response = await fetch(`${config.apiBase}/v1/payments/search?${query.toString()}`, {
    headers: { Authorization: `Bearer ${config.accessToken}` },
    cache: "no-store",
  });
  const data = await readJson(response);
  if (!response.ok) throw new Error(mercadoPagoError(data, response.status));
  const results = (data as { results?: unknown } | null)?.results;
  return Array.isArray(results) ? (results as MercadoPagoPayment[]) : [];
}

export interface OnlineOrderInput {
  id: string;
  total: number;
  customerEmail?: string;
}

/** Cria um pagamento Pix transparente e devolve o QR Code e o código copia e cola. */
export async function createMercadoPagoPixPayment(
  order: OnlineOrderInput,
  siteUrl: string,
  config: MercadoPagoConfig = getMercadoPagoConfig(),
): Promise<MercadoPagoPayment> {
  if (!isMercadoPagoConfigured(config)) throw new Error("Mercado Pago não está configurado neste servidor.");
  const base = cleanSiteUrl(siteUrl);
  const email = order.customerEmail?.trim() || `cliente-${order.id}@nardoevera.valemind.tech`;
  const response = await fetch(`${config.apiBase}/v1/payments`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${config.accessToken}`,
      "Content-Type": "application/json",
      "X-Idempotency-Key": `pix-${order.id}`,
    },
    body: JSON.stringify({
      transaction_amount: Math.round(order.total * 100) / 100,
      description: `Pedido ${order.id} - Nardo e Vera`,
      payment_method_id: "pix",
      external_reference: order.id,
      notification_url: `${base}/api/payments/mercadopago/webhook`,
      payer: { email },
      metadata: { order_id: order.id },
    }),
    cache: "no-store",
  });
  const data = await readJson(response);
  if (!response.ok) throw new Error(mercadoPagoError(data, response.status));
  return paymentFromResponse(data, response.status);
}

export interface CardPaymentInput {
  token: string;
  paymentMethodId: string;
  installments: number;
  issuerId?: string | number;
  processingMode?: string;
  paymentMethodOptionId?: string;
  payer?: {
    email?: string;
    identification?: { type?: string; number?: string };
  };
}

/** Cria um pagamento com cartão tokenizado pelo Brick (Checkout Transparente). */
export async function createMercadoPagoCardPayment(
  order: OnlineOrderInput,
  card: CardPaymentInput,
  siteUrl: string,
  config: MercadoPagoConfig = getMercadoPagoConfig(),
): Promise<MercadoPagoPayment> {
  if (!isMercadoPagoConfigured(config)) throw new Error("Mercado Pago não está configurado neste servidor.");
  const base = cleanSiteUrl(siteUrl);
  const email = order.customerEmail?.trim() || card.payer?.email?.trim() || "";
  if (!email) throw new Error("Informe um e-mail para o pagamento.");
  const rawIssuer = card.issuerId !== undefined && card.issuerId !== null ? String(card.issuerId).trim() : "";
  const issuerId = rawIssuer ? (/^\d+$/.test(rawIssuer) ? Number(rawIssuer) : rawIssuer) : undefined;
  const payer: Record<string, unknown> = { email };
  const identification = card.payer?.identification;
  if (identification?.type && identification?.number) {
    payer.identification = { type: String(identification.type), number: String(identification.number) };
  }
  const tokenFingerprint = createHash("sha256").update(card.token).digest("hex").slice(0, 16);

  const response = await fetch(`${config.apiBase}/v1/payments`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${config.accessToken}`,
      "Content-Type": "application/json",
      // O mesmo token (mesma tentativa) reaproveita a chave; um cartão novo gera outra tentativa.
      "X-Idempotency-Key": `card-${order.id}-${tokenFingerprint}`,
    },
    body: JSON.stringify({
      token: card.token,
      payment_method_id: card.paymentMethodId,
      installments: card.installments,
      transaction_amount: Math.round(order.total * 100) / 100,
      description: `Pedido ${order.id} - Nardo e Vera`,
      external_reference: order.id,
      notification_url: `${base}/api/payments/mercadopago/webhook`,
      payer,
      metadata: { order_id: order.id },
      ...(issuerId !== undefined ? { issuer_id: issuerId } : {}),
      ...(card.processingMode ? { processing_mode: card.processingMode } : {}),
      ...(card.paymentMethodOptionId ? { payment_method_option_id: card.paymentMethodOptionId } : {}),
    }),
    cache: "no-store",
  });
  const data = await readJson(response);
  if (!response.ok) throw new Error(mercadoPagoError(data, response.status));
  return paymentFromResponse(data, response.status);
}

/** Cancela um pagamento ainda pendente no Mercado Pago (Pix/cartão/boleto não pago). */
export async function cancelMercadoPagoPayment(
  paymentId: string,
  config: MercadoPagoConfig = getMercadoPagoConfig(),
): Promise<MercadoPagoPayment> {
  if (!isMercadoPagoConfigured(config)) throw new Error("Mercado Pago não está configurado neste servidor.");
  const response = await fetch(`${config.apiBase}/v1/payments/${encodeURIComponent(paymentId)}`, {
    method: "PUT",
    headers: {
      Authorization: `Bearer ${config.accessToken}`,
      "Content-Type": "application/json",
      "X-Idempotency-Key": `cancel-${paymentId}`,
    },
    body: JSON.stringify({ status: "cancelled" }),
    cache: "no-store",
  });
  const data = await readJson(response);
  if (!response.ok) throw new Error(mercadoPagoError(data, response.status));
  return paymentFromResponse(data, response.status);
}

/** Estorna o pagamento inteiro no Mercado Pago. */
export async function refundMercadoPagoPayment(
  paymentId: string,
  config: MercadoPagoConfig = getMercadoPagoConfig(),
): Promise<{ id: string; status: string }> {
  if (!isMercadoPagoConfigured(config)) throw new Error("Mercado Pago não está configurado neste servidor.");
  const response = await fetch(`${config.apiBase}/v1/payments/${encodeURIComponent(paymentId)}/refunds`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${config.accessToken}`,
      "Content-Type": "application/json",
      "X-Idempotency-Key": `refund-${paymentId}`,
    },
    body: JSON.stringify({}),
    cache: "no-store",
  });
  const data = await readJson(response);
  if (!response.ok) throw new Error(mercadoPagoError(data, response.status));
  const refund = (data ?? {}) as { id?: number | string; status?: string };
  return { id: String(refund.id ?? ""), status: String(refund.status ?? "approved") };
}

/** Testa o Access Token consultando a conta dona das credenciais. */
export async function testMercadoPagoConnection(
  config: MercadoPagoConfig = getMercadoPagoConfig(),
): Promise<{ nickname: string; email: string }> {
  if (!isMercadoPagoConfigured(config)) throw new Error("Credenciais do Mercado Pago não configuradas.");
  const response = await fetch(`${config.apiBase}/users/me`, {
    headers: { Authorization: `Bearer ${config.accessToken}` },
    cache: "no-store",
  });
  const data = await readJson(response);
  if (!response.ok) throw new Error(mercadoPagoError(data, response.status));
  const user = (data ?? {}) as { nickname?: string; email?: string };
  return { nickname: user.nickname ?? "", email: user.email ?? "" };
}

export function parseSignatureHeader(header: string | null | undefined): { ts?: string; v1?: string } {
  const parsed: { ts?: string; v1?: string } = {};
  for (const part of String(header ?? "").split(",")) {
    const separator = part.indexOf("=");
    if (separator < 0) continue;
    const key = part.slice(0, separator).trim();
    const value = part.slice(separator + 1).trim();
    if (key === "ts") parsed.ts = value;
    if (key === "v1") parsed.v1 = value;
  }
  return parsed;
}

/**
 * Valida a assinatura das notificações do Mercado Pago (x-signature + x-request-id).
 * Sem segredo configurado, a validação é ignorada (o pagamento ainda é conferido na API do MP).
 */
export function verifyMercadoPagoSignature(input: {
  secret?: string | null;
  xSignature?: string | null;
  xRequestId?: string | null;
  dataId?: string | null;
}): { valid: boolean; skipped: boolean } {
  const secret = String(input.secret ?? "");
  if (!secret) return { valid: true, skipped: true };
  const { ts, v1 } = parseSignatureHeader(input.xSignature);
  if (!ts || !v1 || !input.dataId) return { valid: false, skipped: false };
  const manifest = `id:${String(input.dataId).toLowerCase()};request-id:${input.xRequestId ?? ""};ts:${ts};`;
  const expected = createHmac("sha256", secret).update(manifest).digest("hex");
  const expectedBuffer = Buffer.from(expected, "utf8");
  const receivedBuffer = Buffer.from(v1.toLowerCase(), "utf8");
  const valid = expectedBuffer.length === receivedBuffer.length && timingSafeEqual(expectedBuffer, receivedBuffer);
  return { valid, skipped: false };
}

export interface PaymentUpdate {
  paymentStatus: PaymentStatus;
  paymentMethod: string;
  paymentDetail: string;
  mpPaymentId: string;
  paidAt?: string;
}

export type ReconcileResult =
  | { ok: true; update: PaymentUpdate; paymentId: string; mpStatus: string; detail: string; amount: number | null }
  | { ok: false; reason: string; paymentId: string; mpStatus: string; detail: string; amount: number | null };

/** Confere o pagamento retornado pelo Mercado Pago contra o pedido antes de atualizar o status. */
export function reconcileMercadoPagoPayment(
  order: Pick<Order, "id" | "total" | "paidAt">,
  payment: MercadoPagoPayment,
): ReconcileResult {
  const paymentId = String(payment.id ?? "");
  const mpStatus = String(payment.status ?? "");
  const detail = String(payment.status_detail ?? "").slice(0, 120);
  const rawAmount = Number(payment.transaction_amount);
  const amount = Number.isFinite(rawAmount) ? rawAmount : null;
  const base = { paymentId, mpStatus, detail, amount };

  if (!paymentId || !mpStatus) return { ok: false, reason: "Pagamento sem identificador ou status.", ...base };
  if (String(payment.external_reference ?? "") !== order.id) {
    return { ok: false, reason: "Pagamento não pertence a este pedido (external_reference divergente).", ...base };
  }
  if (payment.currency_id && payment.currency_id.toUpperCase() !== "BRL") {
    return { ok: false, reason: `Moeda do pagamento diferente de BRL (${payment.currency_id}).`, ...base };
  }
  if (amount === null || Math.round(amount * 100) !== Math.round(order.total * 100)) {
    return { ok: false, reason: `Valor do pagamento (${amount ?? "vazio"}) diferente do total do pedido (${order.total}).`, ...base };
  }

  const paymentStatus = mapMercadoPagoStatus(mpStatus);
  const paymentMethod = describeMercadoPagoMethod(payment.payment_method_id, payment.payment_type_id);
  let paidAt: string | undefined;
  if (paymentStatus === "pago") {
    const approved = payment.date_approved ? new Date(payment.date_approved) : null;
    paidAt = order.paidAt || (approved && !Number.isNaN(approved.getTime()) ? approved.toISOString() : new Date().toISOString());
  }
  return {
    ok: true,
    update: {
      paymentStatus,
      paymentMethod,
      paymentDetail: detail,
      mpPaymentId: paymentId,
      ...(paidAt ? { paidAt } : {}),
    },
    ...base,
  };
}
