import { test } from "node:test";
import assert from "node:assert/strict";
import {
  buildPreferenceItems,
  parseSignatureHeader,
  reconcileMercadoPagoPayment,
  verifyMercadoPagoSignature,
  type MercadoPagoPayment,
} from "./mercadopago.ts";
import {
  countsAsRevenue,
  decidePaymentTransition,
  describeMercadoPagoDetail,
  describeMercadoPagoMethod,
  isPaymentFlow,
  isPaymentStatus,
  mapMercadoPagoStatus,
  PAYMENT_STATUS_LABEL,
} from "./status.ts";
import { createHmac } from "node:crypto";

test("mapMercadoPagoStatus traduz os status do Mercado Pago", () => {
  assert.equal(mapMercadoPagoStatus("approved"), "pago");
  assert.equal(mapMercadoPagoStatus("rejected"), "recusado");
  assert.equal(mapMercadoPagoStatus("cancelled"), "cancelado");
  assert.equal(mapMercadoPagoStatus("refunded"), "estornado");
  assert.equal(mapMercadoPagoStatus("charged_back"), "estornado");
  assert.equal(mapMercadoPagoStatus("in_mediation"), "em_analise");
  assert.equal(mapMercadoPagoStatus("pending"), "pendente");
  assert.equal(mapMercadoPagoStatus("in_process"), "pendente");
  assert.equal(mapMercadoPagoStatus("authorized"), "pendente");
  assert.equal(mapMercadoPagoStatus("qualquer_coisa"), "pendente");
  assert.equal(mapMercadoPagoStatus(null), "pendente");
});

test("rótulos, tipos e formas de pagamento", () => {
  assert.equal(isPaymentStatus("pago"), true);
  assert.equal(isPaymentStatus("sumiu"), false);
  assert.equal(isPaymentStatus(null), false);
  assert.equal(isPaymentFlow("checkout_pro"), true);
  assert.equal(isPaymentFlow("card"), true);
  assert.equal(isPaymentFlow("whatsapp"), false);
  assert.ok(PAYMENT_STATUS_LABEL.pago.length > 0);

  assert.equal(describeMercadoPagoMethod("pix", "bank_transfer"), "Pix");
  assert.equal(describeMercadoPagoMethod("master", "credit_card"), "Cartão de crédito");
  assert.equal(describeMercadoPagoMethod("visa", "debit_card"), "Cartão de débito");
  assert.equal(describeMercadoPagoMethod("boleto", "ticket"), "Boleto");
  assert.equal(describeMercadoPagoMethod("account_money", "account_money"), "Saldo Mercado Pago");
  assert.equal(describeMercadoPagoMethod(undefined, undefined), "Mercado Pago");

  assert.equal(describeMercadoPagoDetail("accredited"), "Pagamento aprovado");
  assert.equal(describeMercadoPagoDetail("cc_rejected_insufficient_amount"), "Saldo insuficiente no cartão");
  assert.equal(describeMercadoPagoDetail("pending_waiting_transfer"), "Aguardando a transferência Pix");
  assert.equal(describeMercadoPagoDetail(""), "");
  assert.equal(describeMercadoPagoDetail("codigo_desconhecido"), "codigo_desconhecido");
});

test("countsAsRevenue só soma pedidos manuais ou pagos e não cancelados", () => {
  assert.equal(countsAsRevenue({ status: "novo" }), true);
  assert.equal(countsAsRevenue({ status: "concluido" }), true);
  assert.equal(countsAsRevenue({ status: "cancelado" }), false);
  assert.equal(countsAsRevenue({ status: "novo", paymentStatus: "pago" }), true);
  assert.equal(countsAsRevenue({ status: "novo", paymentStatus: "pendente" }), false);
  assert.equal(countsAsRevenue({ status: "novo", paymentStatus: "recusado" }), false);
  assert.equal(countsAsRevenue({ status: "novo", paymentStatus: "estornado" }), false);
  assert.equal(countsAsRevenue({ status: "cancelado", paymentStatus: "pago" }), false);
});

test("decidePaymentTransition protege pagamento aprovado e ignora tentativas antigas", () => {
  // Pedido ainda sem pagamento online registrado aceita qualquer transição.
  assert.equal(decidePaymentTransition({}, { paymentStatus: "pago", mpPaymentId: "1" }).apply, true);

  // Pedido recém-criado no checkout (pendente, sem mpPaymentId) aceita a primeira notificação, inclusive recusa/cancelamento.
  assert.equal(
    decidePaymentTransition({ paymentStatus: "pendente" }, { paymentStatus: "recusado", mpPaymentId: "1" }).apply,
    true,
  );
  assert.equal(
    decidePaymentTransition({ paymentStatus: "pendente" }, { paymentStatus: "cancelado", mpPaymentId: "1" }).apply,
    true,
  );
  assert.equal(
    decidePaymentTransition({ paymentStatus: "pendente" }, { paymentStatus: "pago", mpPaymentId: "1" }).apply,
    true,
  );

  // Mesmo pagamento e mesmo status: duplicado.
  const duplicate = decidePaymentTransition(
    { paymentStatus: "pendente", mpPaymentId: "1" },
    { paymentStatus: "pendente", mpPaymentId: "1" },
  );
  assert.equal(duplicate.apply, false);
  assert.equal(duplicate.outcome, "duplicado");

  // Pendente -> pago, pago -> estornado e pago -> em análise (mediação) no mesmo pagamento.
  assert.equal(
    decidePaymentTransition({ paymentStatus: "pendente", mpPaymentId: "1" }, { paymentStatus: "pago", mpPaymentId: "1" }).apply,
    true,
  );
  assert.equal(
    decidePaymentTransition({ paymentStatus: "pago", mpPaymentId: "1" }, { paymentStatus: "estornado", mpPaymentId: "1" }).apply,
    true,
  );
  assert.equal(
    decidePaymentTransition({ paymentStatus: "pago", mpPaymentId: "1" }, { paymentStatus: "em_analise", mpPaymentId: "1" }).apply,
    true,
  );

  // Pago não volta para pendente/recusado/cancelado no mesmo pagamento.
  const regression = decidePaymentTransition(
    { paymentStatus: "pago", mpPaymentId: "1" },
    { paymentStatus: "pendente", mpPaymentId: "1" },
  );
  assert.equal(regression.apply, false);
  assert.equal(regression.outcome, "ignorado");

  // Estorno é final para o mesmo pagamento.
  assert.equal(
    decidePaymentTransition({ paymentStatus: "estornado", mpPaymentId: "1" }, { paymentStatus: "pago", mpPaymentId: "1" }).apply,
    false,
  );

  // Notificação de outro pagamento não mexe em pedido pago; outro aprovado vira conflito.
  const otherPending = decidePaymentTransition(
    { paymentStatus: "pago", mpPaymentId: "1" },
    { paymentStatus: "pendente", mpPaymentId: "2" },
  );
  assert.equal(otherPending.apply, false);
  assert.equal(otherPending.outcome, "ignorado");

  const otherApproved = decidePaymentTransition(
    { paymentStatus: "pago", mpPaymentId: "1" },
    { paymentStatus: "pago", mpPaymentId: "2" },
  );
  assert.equal(otherApproved.apply, false);
  assert.equal(otherApproved.outcome, "conflito");

  // Estorno de outro pagamento não estorna o pagamento aprovado atual.
  const otherRefund = decidePaymentTransition(
    { paymentStatus: "pago", mpPaymentId: "1" },
    { paymentStatus: "estornado", mpPaymentId: "2" },
  );
  assert.equal(otherRefund.apply, false);
  assert.equal(otherRefund.outcome, "ignorado");

  // Pendente com id 1 não é derrubado por recusa de outro id (tentativa antiga).
  const staleRejected = decidePaymentTransition(
    { paymentStatus: "pendente", mpPaymentId: "1" },
    { paymentStatus: "recusado", mpPaymentId: "2" },
  );
  assert.equal(staleRejected.apply, false);
  assert.equal(staleRejected.outcome, "ignorado");

  // Nova tentativa pendente substitui a recusada; pagamento aprovado novo também.
  assert.equal(
    decidePaymentTransition({ paymentStatus: "recusado", mpPaymentId: "1" }, { paymentStatus: "pendente", mpPaymentId: "2" }).apply,
    true,
  );
  assert.equal(
    decidePaymentTransition({ paymentStatus: "recusado", mpPaymentId: "1" }, { paymentStatus: "pago", mpPaymentId: "2" }).apply,
    true,
  );
  // Recusa de outra tentativa não apaga a recusa já registrada.
  assert.equal(
    decidePaymentTransition({ paymentStatus: "recusado", mpPaymentId: "1" }, { paymentStatus: "recusado", mpPaymentId: "2" }).apply,
    false,
  );
  // Pago -> recusado de outro id é ignorado.
  assert.equal(
    decidePaymentTransition({ paymentStatus: "pago", mpPaymentId: "1" }, { paymentStatus: "recusado", mpPaymentId: "2" }).apply,
    false,
  );
});

test("buildPreferenceItems fecha o total em centavos e rateia o desconto do cupom", () => {
  assert.deepEqual(buildPreferenceItems({ items: [], total: 0 }), []);

  const items = [
    { productId: "a", name: "Película 3D", variant: "Padrão", quantity: 3, unitPrice: 10, lineTotal: 30 },
    { productId: "b", name: "Capa", variant: "Azul", quantity: 2, unitPrice: 9.99, lineTotal: 19.98 },
  ];
  const withoutDiscount = buildPreferenceItems({ items, total: 49.98 });
  assert.equal(withoutDiscount.length, 2);
  assert.equal(withoutDiscount[0].title, "Película 3D");
  assert.equal(withoutDiscount[1].title, "Capa — Azul");
  assert.equal(withoutDiscount[0].unit_price, 10);
  assert.equal(withoutDiscount[1].unit_price, 9.99);
  assert.equal(withoutDiscount.every((item) => item.currency_id === "BRL"), true);
  const sum = (list: typeof withoutDiscount) =>
    list.reduce((total, item) => total + Math.round(item.unit_price * 100) * item.quantity, 0);
  assert.equal(sum(withoutDiscount), 4998);

  const discounted = buildPreferenceItems({ items, total: 40.48 });
  assert.equal(sum(discounted), 4048);
  for (const item of discounted) {
    assert.equal(Number.isInteger(Math.round(item.unit_price * 100)), true);
    assert.equal(Math.abs(item.unit_price * 100 - Math.round(item.unit_price * 100)) < 1e-6, true);
  }

  // Rateio que não divide por inteiro gera item de ajuste para fechar exatamente o total.
  const indivisible = buildPreferenceItems({
    items: [{ productId: "c", name: "Kit", variant: "Padrão", quantity: 3, unitPrice: 3.34, lineTotal: 10.02 }],
    total: 8,
  });
  assert.equal(sum(indivisible), 800);
  assert.equal(indivisible.some((item) => item.id === "ajuste"), true);
  assert.equal(indivisible[0].unit_price, 2.66);
});

test("verifyMercadoPagoSignature valida o manifesto e ignora quando não há segredo", () => {
  const secret = "segredo-teste";
  const ts = "1704908010";
  const requestId = "req-123";
  const dataId = "ABC123";
  const manifest = `id:abc123;request-id:${requestId};ts:${ts};`;
  const signature = createHmac("sha256", secret).update(manifest).digest("hex");

  assert.deepEqual(parseSignatureHeader(`ts=${ts},v1=${signature}`), { ts, v1: signature });
  assert.deepEqual(parseSignatureHeader(null), {});
  assert.deepEqual(parseSignatureHeader("lixo,ts=1,v1=abc,outro=2"), { ts: "1", v1: "abc" });

  assert.deepEqual(
    verifyMercadoPagoSignature({ secret, xSignature: `ts=${ts},v1=${signature}`, xRequestId: requestId, dataId }),
    { valid: true, skipped: false },
  );
  assert.deepEqual(
    verifyMercadoPagoSignature({ secret, xSignature: `ts=${ts},v1=${signature}`, xRequestId: "outro", dataId }),
    { valid: false, skipped: false },
  );
  assert.deepEqual(
    verifyMercadoPagoSignature({ secret, xSignature: `ts=${ts},v1=${signature}`, xRequestId: requestId, dataId: "outro" }),
    { valid: false, skipped: false },
  );
  assert.deepEqual(
    verifyMercadoPagoSignature({ secret, xSignature: `ts=${ts}`, xRequestId: requestId, dataId }),
    { valid: false, skipped: false },
  );
  assert.deepEqual(verifyMercadoPagoSignature({ secret, xSignature: "", xRequestId: "", dataId }), {
    valid: false,
    skipped: false,
  });
  assert.deepEqual(
    verifyMercadoPagoSignature({ secret: "", xSignature: "qualquer", xRequestId: requestId, dataId }),
    { valid: true, skipped: true },
  );
});

test("reconcileMercadoPagoPayment confere pedido, valor e moeda antes de atualizar", () => {
  const order = { id: "ped-1", total: 59.9, paidAt: undefined as string | undefined };
  const base: MercadoPagoPayment = {
    id: 123,
    status: "approved",
    status_detail: "accredited",
    external_reference: "ped-1",
    transaction_amount: 59.9,
    currency_id: "BRL",
    payment_method_id: "pix",
    payment_type_id: "bank_transfer",
    date_approved: "2026-12-16T12:00:00.000Z",
  };

  const ok = reconcileMercadoPagoPayment(order, base);
  assert.equal(ok.ok, true);
  if (ok.ok) {
    assert.equal(ok.update.paymentStatus, "pago");
    assert.equal(ok.update.paymentMethod, "Pix");
    assert.equal(ok.update.mpPaymentId, "123");
    assert.equal(ok.update.paidAt, "2026-12-16T12:00:00.000Z");
  }

  // Mantém o primeiro paidAt já registrado.
  const kept = reconcileMercadoPagoPayment({ ...order, paidAt: "2026-12-15T10:00:00.000Z" }, base);
  assert.equal(kept.ok, true);
  if (kept.ok) assert.equal(kept.update.paidAt, "2026-12-15T10:00:00.000Z");

  const rejected = reconcileMercadoPagoPayment(order, {
    ...base,
    status: "rejected",
    status_detail: "cc_rejected_insufficient_amount",
    payment_method_id: "master",
    payment_type_id: "credit_card",
  });
  assert.equal(rejected.ok, true);
  if (rejected.ok) {
    assert.equal(rejected.update.paymentStatus, "recusado");
    assert.equal(rejected.update.paymentMethod, "Cartão de crédito");
    assert.equal(rejected.update.paidAt, undefined);
  }

  const refunded = reconcileMercadoPagoPayment(order, { ...base, status: "refunded", status_detail: "refunded" });
  assert.equal(refunded.ok, true);
  if (refunded.ok) assert.equal(refunded.update.paymentStatus, "estornado");

  const wrongReference = reconcileMercadoPagoPayment(order, { ...base, external_reference: "ped-2" });
  assert.equal(wrongReference.ok, false);
  if (!wrongReference.ok) assert.match(wrongReference.reason, /external_reference/);

  const wrongAmount = reconcileMercadoPagoPayment(order, { ...base, transaction_amount: 59.89 });
  assert.equal(wrongAmount.ok, false);
  if (!wrongAmount.ok) assert.match(wrongAmount.reason, /Valor/);

  const wrongCurrency = reconcileMercadoPagoPayment(order, { ...base, currency_id: "USD" });
  assert.equal(wrongCurrency.ok, false);
  if (!wrongCurrency.ok) assert.match(wrongCurrency.reason, /Moeda/);

  const missingId = reconcileMercadoPagoPayment(order, { ...base, id: "" });
  assert.equal(missingId.ok, false);

  const missingAmount = reconcileMercadoPagoPayment(order, { ...base, transaction_amount: undefined });
  assert.equal(missingAmount.ok, false);
});
