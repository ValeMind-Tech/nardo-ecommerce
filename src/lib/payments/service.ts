import { randomBytes, timingSafeEqual } from "node:crypto";
import {
  findOrderById,
  recordPaymentEvent,
  updateOrderPayment,
  type Order,
} from "../db.ts";
import { getMercadoPagoConfig, isMercadoPagoConfigured } from "./config.ts";
import {
  getMercadoPagoPayment,
  reconcileMercadoPagoPayment,
  searchMercadoPagoPayments,
  type MercadoPagoPayment,
  type MercadoPagoPixData,
} from "./mercadopago.ts";
import { decidePaymentTransition, mapMercadoPagoStatus } from "./status.ts";

/** Gera o token secreto que dá acesso à página pública do pedido (/pedido/[id]?token=...). */
export function newOrderToken(): string {
  return randomBytes(18).toString("base64url");
}

export function verifyOrderToken(order: Pick<Order, "publicToken"> | undefined, token: string | null | undefined): boolean {
  const expected = order?.publicToken ?? "";
  const received = String(token ?? "");
  if (!expected || !received) return false;
  const expectedBuffer = Buffer.from(expected, "utf8");
  const receivedBuffer = Buffer.from(received, "utf8");
  return expectedBuffer.length === receivedBuffer.length && timingSafeEqual(expectedBuffer, receivedBuffer);
}

export type PaymentSource = "webhook" | "sync" | "process" | "admin";
export type ApplyOutcome = "atualizado" | "duplicado" | "ignorado" | "conflito" | "divergencia";

export interface ApplyResult {
  order: Order;
  outcome: ApplyOutcome;
  message: string;
}

/**
 * Confere o pagamento do Mercado Pago contra o pedido, aplica a transição de status e registra o evento.
 * É a única porta de entrada para mudar o pagamento de um pedido.
 */
export function applyMercadoPagoPayment(
  order: Order,
  payment: MercadoPagoPayment,
  context: { source: PaymentSource; eventType?: string },
): ApplyResult {
  const reconcile = reconcileMercadoPagoPayment(order, payment);
  const base = {
    orderId: order.id,
    mpPaymentId: reconcile.paymentId,
    eventType: context.eventType ?? context.source,
    mpStatus: reconcile.mpStatus,
    mpStatusDetail: reconcile.detail,
    amount: reconcile.amount,
  };

  if (!reconcile.ok) {
    recordPaymentEvent({ ...base, outcome: "divergencia", message: reconcile.reason });
    return { order, outcome: "divergencia", message: reconcile.reason };
  }

  const update = reconcile.update;
  const decision = decidePaymentTransition(order, {
    paymentStatus: update.paymentStatus,
    mpPaymentId: update.mpPaymentId,
  });
  if (!decision.apply) {
    // Consultas de status (polling da página do pedido) não repetem eventos quando nada mudou.
    if (!(decision.outcome === "duplicado" && context.source === "sync")) {
      recordPaymentEvent({ ...base, outcome: decision.outcome, message: decision.message });
    }
    return { order, outcome: decision.outcome, message: decision.message };
  }

  updateOrderPayment(order.id, {
    paymentStatus: update.paymentStatus,
    paymentMethod: update.paymentMethod,
    paymentDetail: update.paymentDetail,
    mpPaymentId: update.mpPaymentId,
    ...(update.paidAt ? { paidAt: update.paidAt } : {}),
  });
  const message = `Pagamento ${update.mpPaymentId} atualizado para "${update.paymentStatus}" (${update.paymentMethod}${
    update.paymentDetail ? ` · ${update.paymentDetail}` : ""
  }).`;
  recordPaymentEvent({ ...base, outcome: "atualizado", message });
  return { order: findOrderById(order.id) ?? order, outcome: "atualizado", message };
}

function pickPaymentForOrder(results: MercadoPagoPayment[]): MercadoPagoPayment | null {
  if (!results.length) return null;
  const approved = results.find((payment) => mapMercadoPagoStatus(payment.status) === "pago");
  return approved ?? results[0];
}

/**
 * Consulta o Mercado Pago e atualiza o pedido sem depender do webhook.
 * Usado ao abrir a página do pedido (search: true concilia o Checkout Pro pelo external_reference
 * e, quando o retorno do Checkout Pro traz payment_id/collection_id, consulta o pagamento direto pelo id)
 * e no polling de status. Falhas de rede são silenciosas: o status atual do banco continua valendo.
 */
export async function syncOrderPayment(
  orderId: string,
  options: { search?: boolean; paymentId?: string | null } = {},
): Promise<Order | undefined> {
  const initial = findOrderById(orderId);
  if (!initial) return undefined;
  const config = getMercadoPagoConfig();
  if (!isMercadoPagoConfigured(config)) return initial;
  if (!initial.paymentFlow) return initial;
  if (initial.paymentStatus === "pago" || initial.paymentStatus === "estornado") return initial;

  try {
    let payment: MercadoPagoPayment | null = null;
    if (initial.paymentFlow === "checkout_pro" && options.search) {
      const returnPaymentId = String(options.paymentId ?? "").trim();
      if (returnPaymentId) {
        try {
          const direct = await getMercadoPagoPayment(returnPaymentId, config);
          // Só aproveita o pagamento do retorno se ele pertencer de fato a este pedido.
          if (String(direct.external_reference ?? "") === initial.id) payment = direct;
        } catch {
          // Segue para a busca pela referência (ex.: pagamento ainda não visível ou id inválido).
        }
      }
      if (!payment) {
        const results = await searchMercadoPagoPayments(initial.id, config);
        payment = pickPaymentForOrder(results);
      }
    }
    if (!payment && initial.mpPaymentId) {
      payment = await getMercadoPagoPayment(initial.mpPaymentId, config);
    }
    if (!payment) return initial;
    return applyMercadoPagoPayment(initial, payment, { source: "sync", eventType: "consulta" }).order;
  } catch {
    return initial;
  }
}

/** Dados do QR Code Pix do pedido pendente (quando o pagamento existe no Mercado Pago). */
export async function getOrderPixData(order: Order): Promise<MercadoPagoPixData | null> {
  if (order.paymentFlow !== "pix" || !order.mpPaymentId) return null;
  if (order.paymentStatus !== "pendente" && order.paymentStatus !== "em_analise") return null;
  try {
    const payment = await getMercadoPagoPayment(order.mpPaymentId);
    const data = payment.point_of_interaction?.transaction_data;
    if (!data || (!data.qr_code && !data.qr_code_base64)) return null;
    return data;
  } catch {
    return null;
  }
}
