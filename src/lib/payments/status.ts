/** Status de pagamento de um pedido e utilitários compartilhados entre servidor, painel e loja. */

export type PaymentStatus = "pendente" | "pago" | "recusado" | "estornado" | "cancelado" | "em_analise";

/** Fluxo de pagamento online escolhido no checkout (ausente em pedidos pelo WhatsApp). */
export type PaymentFlow = "checkout_pro" | "pix" | "card";

export function isPaymentFlow(value: unknown): value is PaymentFlow {
  return value === "checkout_pro" || value === "pix" || value === "card";
}

export const PAYMENT_FLOW_LABEL: Record<PaymentFlow, string> = {
  checkout_pro: "Mercado Pago",
  pix: "Pix online",
  card: "Cartão online",
};

export const PAYMENT_STATUS_LABEL: Record<PaymentStatus, string> = {
  pendente: "Aguardando pagamento",
  pago: "Pago",
  recusado: "Recusado",
  estornado: "Estornado",
  cancelado: "Cancelado",
  em_analise: "Em análise",
};

/** Ordem sugerida para filtros e legenda no painel. */
export const PAYMENT_STATUS_ORDER: PaymentStatus[] = [
  "pago",
  "pendente",
  "em_analise",
  "recusado",
  "estornado",
  "cancelado",
];

export function isPaymentStatus(value: unknown): value is PaymentStatus {
  return typeof value === "string" && value in PAYMENT_STATUS_LABEL;
}

/** Traduz o status bruto do Mercado Pago para o status usado no pedido. */
export function mapMercadoPagoStatus(mpStatus: string | null | undefined): PaymentStatus {
  switch (String(mpStatus ?? "").toLowerCase()) {
    case "approved":
      return "pago";
    case "rejected":
      return "recusado";
    case "cancelled":
      return "cancelado";
    case "refunded":
    case "charged_back":
      return "estornado";
    case "in_mediation":
      return "em_analise";
    case "pending":
    case "in_process":
    case "authorized":
    default:
      return "pendente";
  }
}

/** Nome amigável da forma de pagamento retornada pelo Mercado Pago (Pix, cartão, boleto...). */
export function describeMercadoPagoMethod(methodId?: string | null, typeId?: string | null): string {
  const method = String(methodId ?? "").toLowerCase();
  const type = String(typeId ?? "").toLowerCase();
  if (method === "pix" || type === "bank_transfer") return "Pix";
  if (type === "ticket") return "Boleto";
  if (type === "credit_card") return "Cartão de crédito";
  if (type === "debit_card") return "Cartão de débito";
  if (type === "prepaid_card") return "Cartão pré-pago";
  if (type === "account_money") return "Saldo Mercado Pago";
  if (type === "atm") return "Caixa eletrônico";
  if (method === "boleto") return "Boleto";
  return type || method || "Mercado Pago";
}

const PAYMENT_DETAIL_LABEL: Record<string, string> = {
  accredited: "Pagamento aprovado",
  pending_contingency: "Processando o pagamento",
  pending_review_manual: "Em análise pela equipe de segurança",
  pending_waiting_payment: "Aguardando o pagamento",
  pending_waiting_transfer: "Aguardando a transferência Pix",
  pending_waiting_for_buyer: "Aguardando o comprador",
  pending_capture: "Pagamento autorizado, aguardando captura",
  partially_refunded: "Estorno parcial realizado",
  refunded: "Estorno realizado",
  charged_back: "Estorno por contestação (chargeback)",
  in_mediation: "Em disputa (mediação)",
  cancelled: "Pagamento cancelado",
  expired: "Pagamento expirado",
  rejected_by_bank: "Recusado pelo banco",
  rejected_by_regulations: "Recusado pelas regras do Mercado Pago",
  cc_rejected_bad_filled_card_number: "Número do cartão incorreto",
  cc_rejected_bad_filled_date: "Validade do cartão incorreta",
  cc_rejected_bad_filled_other: "Dados do cartão incorretos",
  cc_rejected_bad_filled_security_code: "Código de segurança incorreto",
  cc_rejected_blacklist: "Cartão recusado pelo emissor",
  cc_rejected_call_for_authorize: "Autorize o pagamento com o banco",
  cc_rejected_card_disabled: "Cartão desabilitado — ative com o emissor",
  cc_rejected_card_error: "Não foi possível processar o cartão",
  cc_rejected_duplicated_payment: "Pagamento duplicado — você já pode ter pago este valor",
  cc_rejected_high_risk: "Pagamento recusado por segurança",
  cc_rejected_insufficient_amount: "Saldo insuficiente no cartão",
  cc_rejected_invalid_installments: "Parcelas inválidas para este cartão",
  cc_rejected_max_attempts: "Limite de tentativas atingido",
  cc_rejected_other_reason: "Pagamento recusado pelo emissor",
};

/** Traduz o código de detalhe do Mercado Pago (status_detail) para texto amigável. */
export function describeMercadoPagoDetail(detail?: string | null): string {
  const code = String(detail ?? "").trim().toLowerCase();
  if (!code) return "";
  return PAYMENT_DETAIL_LABEL[code] ?? code;
}

/** Pedido online só entra no faturamento quando o Mercado Pago confirma o pagamento. */
export function countsAsRevenue(order: { status: string; paymentStatus?: PaymentStatus }): boolean {
  if (order.status === "cancelado") return false;
  return order.paymentStatus == null || order.paymentStatus === "pago";
}

export interface PaymentStateLike {
  paymentStatus?: PaymentStatus;
  mpPaymentId?: string;
}

export interface IncomingPaymentState {
  paymentStatus: PaymentStatus;
  mpPaymentId: string;
}

export type TransitionDecision =
  | { apply: true; outcome: "atualizado" }
  | { apply: false; outcome: "duplicado" | "ignorado" | "conflito"; message: string };

/**
 * Decide se uma notificação do Mercado Pago deve alterar o pagamento do pedido.
 * Evita rebaixar um pagamento já aprovado, sobrescrever o pagamento atual com uma tentativa
 * antiga e registrar o mesmo status duas vezes.
 */
export function decidePaymentTransition(
  current: PaymentStateLike,
  incoming: IncomingPaymentState,
): TransitionDecision {
  const cur = current.paymentStatus;
  if (!cur) return { apply: true, outcome: "atualizado" };

  const currentId = current.mpPaymentId ?? "";
  const incomingId = incoming.mpPaymentId;

  // Pedido recém-criado no checkout (pendente sem tentativa registrada): a primeira notificação define o pagamento.
  if (!currentId) {
    if (cur === "pago") {
      if (incoming.paymentStatus === "pago") {
        return { apply: false, outcome: "duplicado", message: "Pagamento já confirmado." };
      }
      if (incoming.paymentStatus === "estornado" || incoming.paymentStatus === "em_analise") {
        return { apply: true, outcome: "atualizado" };
      }
      return { apply: false, outcome: "ignorado", message: "Pedido já está pago; notificação anterior foi ignorada." };
    }
    if (cur === "estornado") {
      return incoming.paymentStatus === "estornado"
        ? { apply: false, outcome: "duplicado", message: "Pagamento já estornado." }
        : { apply: false, outcome: "ignorado", message: "Pagamento já estornado; notificação não altera o status." };
    }
    return { apply: true, outcome: "atualizado" };
  }

  const samePayment = currentId === incomingId;

  if (samePayment) {
    if (cur === incoming.paymentStatus) {
      return { apply: false, outcome: "duplicado", message: `Status "${incoming.paymentStatus}" já registrado para este pagamento.` };
    }
    if (cur === "estornado") {
      return { apply: false, outcome: "ignorado", message: "Pagamento já estornado; notificação não altera o status." };
    }
    if (
      cur === "pago" &&
      (incoming.paymentStatus === "pendente" || incoming.paymentStatus === "recusado" || incoming.paymentStatus === "cancelado")
    ) {
      return { apply: false, outcome: "ignorado", message: "Pedido já está pago; notificação anterior foi ignorada." };
    }
    if (
      (cur === "recusado" || cur === "cancelado") &&
      (incoming.paymentStatus === "pendente" || incoming.paymentStatus === "em_analise")
    ) {
      return { apply: false, outcome: "ignorado", message: "Pagamento já foi encerrado; notificação anterior foi ignorada." };
    }
    return { apply: true, outcome: "atualizado" };
  }

  if (incoming.paymentStatus === "pago") {
    if (cur === "pago") {
      return {
        apply: false,
        outcome: "conflito",
        message: `Outro pagamento aprovado (${incomingId}) para pedido já pago com ${currentId || "outro pagamento"}. Verifique no Mercado Pago.`,
      };
    }
    if (cur === "estornado") {
      return {
        apply: false,
        outcome: "conflito",
        message: `Novo pagamento aprovado (${incomingId}) para pedido com pagamento estornado. Verifique no Mercado Pago.`,
      };
    }
    return { apply: true, outcome: "atualizado" };
  }

  if (cur === "pago") {
    return { apply: false, outcome: "ignorado", message: "Pedido já está pago; notificação de outro pagamento foi ignorada." };
  }
  if (cur === "estornado") {
    return { apply: false, outcome: "ignorado", message: "Pagamento já estornado; notificação de outro pagamento foi ignorada." };
  }
  if (cur === "pendente" || cur === "em_analise") {
    if (incoming.paymentStatus === "pendente" || incoming.paymentStatus === "em_analise") {
      return { apply: true, outcome: "atualizado" };
    }
    return {
      apply: false,
      outcome: "ignorado",
      message: `Notificação do pagamento ${incomingId} não altera a tentativa atual (${currentId || "sem id"}).`,
    };
  }

  // Pagamento atual recusado ou cancelado: só uma nova tentativa em andamento (ou um novo pagamento aprovado) substitui.
  if (incoming.paymentStatus === "pendente" || incoming.paymentStatus === "em_analise") {
    return { apply: true, outcome: "atualizado" };
  }
  return {
    apply: false,
    outcome: "ignorado",
    message: `Notificação do pagamento ${incomingId} não altera o pagamento atual (${currentId || "sem id"}).`,
  };
}
