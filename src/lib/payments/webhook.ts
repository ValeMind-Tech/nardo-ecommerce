import { findOrderById, recordPaymentEvent } from "../db.ts";
import { getMercadoPagoConfig, isMercadoPagoConfigured } from "./config.ts";
import { getMercadoPagoPayment, verifyMercadoPagoSignature } from "./mercadopago.ts";
import { applyMercadoPagoPayment } from "./service.ts";

export interface NotificationInput {
  /** ID do pagamento enviado pelo Mercado Pago (query data.id, corpo ou legado ?id=). */
  dataId?: string | null;
  /** data.id exatamente como veio na query string, usado no manifesto da assinatura. */
  queryDataId?: string | null;
  /** Tipo do evento: payment, merchant_order, etc. */
  type?: string | null;
  action?: string | null;
  xSignature?: string | null;
  xRequestId?: string | null;
}

export interface NotificationResult {
  status: number;
  body: { ok: boolean; outcome?: string; message?: string };
}

function shortMessage(value: string): string {
  return value.slice(0, 300);
}

/**
 * Processa uma notificação do Mercado Pago:
 * 1. ignora eventos que não são de pagamento;
 * 2. valida a assinatura x-signature quando há segredo configurado;
 * 3. busca o pagamento na API do MP (nunca confia só no corpo do webhook);
 * 4. concilia com o pedido e aplica a transição de forma idempotente.
 */
export async function handleMercadoPagoNotification(input: NotificationInput): Promise<NotificationResult> {
  const type = String(input.type ?? "").trim().toLowerCase();
  const action = String(input.action ?? "").trim().toLowerCase();
  const isPaymentEvent = type === "payment" || (!type && action.startsWith("payment."));
  if (!isPaymentEvent) {
    return { status: 200, body: { ok: true, outcome: "ignorado", message: "Evento que não é de pagamento ignorado." } };
  }

  const dataId = String(input.dataId ?? "").trim();
  if (!dataId) {
    return { status: 400, body: { ok: false, outcome: "invalido", message: "Notificação sem data.id." } };
  }

  const config = getMercadoPagoConfig();
  const signature = verifyMercadoPagoSignature({
    secret: config.webhookSecret,
    xSignature: input.xSignature,
    xRequestId: input.xRequestId,
    dataId: input.queryDataId ?? dataId,
  });
  if (!signature.valid) {
    recordPaymentEvent({
      mpPaymentId: dataId,
      eventType: "webhook",
      outcome: "assinatura-invalida",
      message: "Assinatura x-signature inválida; notificação recusada.",
    });
    return { status: 401, body: { ok: false, outcome: "assinatura-invalida", message: "Assinatura inválida." } };
  }

  if (!isMercadoPagoConfigured(config)) {
    recordPaymentEvent({
      mpPaymentId: dataId,
      eventType: "webhook",
      outcome: "erro",
      message: "Notificação recebida, mas o Mercado Pago não está configurado neste servidor.",
    });
    return { status: 200, body: { ok: false, outcome: "nao-configurado", message: "Mercado Pago não configurado." } };
  }

  let payment;
  try {
    payment = await getMercadoPagoPayment(dataId, config);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erro ao consultar o pagamento.";
    recordPaymentEvent({
      mpPaymentId: dataId,
      eventType: "webhook",
      outcome: "erro-consulta",
      message: shortMessage(message),
    });
    return { status: 500, body: { ok: false, outcome: "erro-consulta", message: "Não foi possível consultar o pagamento." } };
  }

  const externalReference = String(payment.external_reference ?? "").trim();
  const order = externalReference ? findOrderById(externalReference) : undefined;
  if (!order) {
    const message = `Pedido "${externalReference || "(sem external_reference)"}" não encontrado para o pagamento ${dataId}.`;
    recordPaymentEvent({
      orderId: externalReference,
      mpPaymentId: dataId,
      eventType: "webhook",
      mpStatus: String(payment.status ?? ""),
      mpStatusDetail: String(payment.status_detail ?? ""),
      amount: Number.isFinite(Number(payment.transaction_amount)) ? Number(payment.transaction_amount) : null,
      outcome: "pedido-nao-encontrado",
      message,
    });
    return { status: 200, body: { ok: false, outcome: "pedido-nao-encontrado", message } };
  }

  const result = applyMercadoPagoPayment(order, payment, { source: "webhook", eventType: "webhook" });
  return { status: 200, body: { ok: true, outcome: result.outcome, message: result.message } };
}
