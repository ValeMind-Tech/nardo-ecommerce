import { NextResponse } from "next/server";
import { z } from "zod";
import { findOrderById, recordPaymentEvent } from "@/lib/db";
import { getMercadoPagoConfig, isMercadoPagoCardConfigured } from "@/lib/payments/config";
import { createMercadoPagoCardPayment } from "@/lib/payments/mercadopago";
import { applyMercadoPagoPayment, verifyOrderToken } from "@/lib/payments/service";
import { siteUrlFromRequest } from "@/lib/site-url";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const cardSchema = z.object({
  token: z.string().min(1, "Token do cartão ausente.").max(4000),
  payment_method_id: z.string().min(1, "Bandeira do cartão ausente.").max(80),
  installments: z.coerce.number().int().min(1).max(24),
  issuer_id: z.union([z.string(), z.number()]).optional().nullable(),
  processing_mode: z.string().max(60).optional().nullable(),
  payment_method_option_id: z.string().max(120).optional().nullable(),
  payer: z
    .object({
      email: z.string().trim().max(160).optional(),
      identification: z
        .object({
          type: z.string().trim().min(1).max(20),
          number: z.string().trim().min(1).max(40),
        })
        .optional(),
    })
    .optional(),
});

const payloadSchema = z.object({
  orderId: z.string().min(1).max(80),
  token: z.string().min(1).max(120),
  card: cardSchema,
});

function cardResultMessage(paymentStatus: string | null | undefined, paymentDetail: string | null | undefined): string {
  if (paymentStatus === "pago") return "Pagamento aprovado!";
  if (paymentStatus === "recusado") return "Pagamento recusado pelo Mercado Pago. Tente novamente com outro cartão.";
  if (paymentStatus === "em_analise") return "Pagamento em análise pelo Mercado Pago.";
  if (paymentStatus === "pendente") return "Pagamento em processamento. A confirmação aparece aqui automaticamente.";
  return paymentDetail || "Não foi possível confirmar o pagamento.";
}

/** Processa o pagamento com cartão tokenizado pelo Brick do Mercado Pago (Checkout Transparente). */
export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Requisição inválida." }, { status: 400 });
  }

  const parsed = payloadSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: "Confira os dados do cartão e tente novamente." },
      { status: 400 },
    );
  }

  const order = findOrderById(parsed.data.orderId);
  if (!order || !verifyOrderToken(order, parsed.data.token)) {
    return NextResponse.json({ ok: false, error: "Link do pedido inválido." }, { status: 403 });
  }
  if (order.paymentFlow !== "card") {
    return NextResponse.json({ ok: false, error: "Este pedido não foi criado para pagamento com cartão." }, { status: 400 });
  }
  if (order.status === "cancelado") {
    return NextResponse.json({ ok: false, error: "Este pedido foi cancelado." }, { status: 409 });
  }
  if (order.paymentStatus === "pago") {
    return NextResponse.json(
      { ok: true, paymentStatus: "pago", paymentDetail: order.paymentDetail ?? "", message: "Este pedido já foi pago." },
    );
  }
  if (order.paymentStatus === "estornado") {
    return NextResponse.json({ ok: false, error: "Este pedido teve o pagamento estornado." }, { status: 409 });
  }
  // Já existe um cartão em processamento: não cobra de novo, só devolve o status para a página acompanhar.
  if ((order.paymentStatus === "pendente" || order.paymentStatus === "em_analise") && order.mpPaymentId) {
    return NextResponse.json({
      ok: true,
      paymentStatus: order.paymentStatus,
      paymentDetail: order.paymentDetail ?? "",
      message: "Já existe um pagamento em processamento para este pedido. A confirmação aparece aqui automaticamente.",
    });
  }

  const config = getMercadoPagoConfig();
  if (!isMercadoPagoCardConfigured(config)) {
    return NextResponse.json(
      { ok: false, error: "Pagamento com cartão indisponível no momento. Escolha outra forma de pagamento." },
      { status: 503 },
    );
  }

  const card = parsed.data.card;
  try {
    const payment = await createMercadoPagoCardPayment(
      { id: order.id, total: order.total, customerEmail: order.customerEmail },
      {
        token: card.token,
        paymentMethodId: card.payment_method_id,
        installments: card.installments,
        issuerId: card.issuer_id ?? undefined,
        processingMode: card.processing_mode ?? undefined,
        paymentMethodOptionId: card.payment_method_option_id ?? undefined,
        payer: card.payer,
      },
      siteUrlFromRequest(request),
      config,
    );
    const applied = applyMercadoPagoPayment(order, payment, { source: "process", eventType: "cartao" });
    const paymentStatus = applied.order.paymentStatus ?? null;
    const paymentDetail = applied.order.paymentDetail ?? "";
    return NextResponse.json({
      ok: true,
      outcome: applied.outcome,
      paymentStatus,
      paymentDetail,
      message: cardResultMessage(paymentStatus, paymentDetail),
    });
  } catch (error) {
    recordPaymentEvent({
      orderId: order.id,
      eventType: "cartao",
      outcome: "erro",
      message: error instanceof Error ? error.message : "Erro ao processar pagamento com cartão.",
    });
    return NextResponse.json(
      { ok: false, error: "Não foi possível processar o cartão agora. Tente novamente em instantes." },
      { status: 502 },
    );
  }
}
