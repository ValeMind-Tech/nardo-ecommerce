import { test } from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";

const dir = mkdtempSync(path.join(os.tmpdir(), "nv-payments-"));
process.env.DATA_DIR = dir;
process.env.MERCADOPAGO_ACCESS_TOKEN = "TEST-token";
process.env.MERCADOPAGO_PUBLIC_KEY = "TEST-public";
process.env.MERCADOPAGO_WEBHOOK_SECRET = "segredo-webhook";
process.env.MERCADOPAGO_API_BASE = "http://mp.test";

const db = await import("../db.ts");
const service = await import("./service.ts");
const webhook = await import("./webhook.ts");
type Order = import("../db.ts").Order;
type MercadoPagoPayment = import("./mercadopago.ts").MercadoPagoPayment;

process.on("exit", () => {
  try {
    rmSync(dir, { recursive: true, force: true });
  } catch {
    // Banco temporário no Windows pode continuar aberto; a pasta é descartável.
  }
});

interface FetchCall {
  url: string;
  init?: RequestInit;
}

async function withFetch<T>(
  handler: (url: string, init?: RequestInit) => Response | Promise<Response>,
  run: (calls: FetchCall[]) => Promise<T>,
): Promise<T> {
  const original = globalThis.fetch;
  const calls: FetchCall[] = [];
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    calls.push({ url, init });
    return handler(url, init);
  }) as typeof fetch;
  try {
    return await run(calls);
  } finally {
    globalThis.fetch = original;
  }
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
}

let seq = 0;

function makeOrder(overrides: Partial<Order> = {}): Order {
  seq += 1;
  return {
    id: `ped-test-${seq}-${Date.now().toString(36)}`,
    createdAt: new Date().toISOString(),
    customerName: "Loja Teste",
    customerPhone: "12999999999",
    customerEmail: "cliente@teste.com",
    city: "Aparecida",
    address: "",
    fulfillment: "retirada",
    payment: "Mercado Pago",
    notes: "",
    discount: 0,
    subtotal: 100,
    total: 100,
    status: "novo",
    items: [{ productId: "nv-1", name: "Película 3D", variant: "Padrão", quantity: 1, unitPrice: 100, lineTotal: 100 }],
    paymentFlow: "pix",
    paymentStatus: "pendente",
    publicToken: "token-seguro",
    ...overrides,
  };
}

function makePayment(overrides: Partial<MercadoPagoPayment> = {}): MercadoPagoPayment {
  return {
    id: 1001,
    status: "approved",
    status_detail: "accredited",
    external_reference: "ped-x",
    transaction_amount: 100,
    currency_id: "BRL",
    payment_method_id: "pix",
    payment_type_id: "bank_transfer",
    date_approved: "2026-12-16T12:00:00.000Z",
    ...overrides,
  };
}

function signatureFor(secret: string, dataId: string, requestId: string, ts: string): string {
  const manifest = `id:${dataId.toLowerCase()};request-id:${requestId};ts:${ts};`;
  const v1 = createHmac("sha256", secret).update(manifest).digest("hex");
  return `ts=${ts},v1=${v1}`;
}

test("applyMercadoPagoPayment aplica, ignora repetição, registra divergência e estorno", () => {
  const order = makeOrder({ paymentFlow: "pix", paymentStatus: "pendente" });
  db.insertOrder(order);

  const first = service.applyMercadoPagoPayment(order, makePayment({ id: 1001, external_reference: order.id }), {
    source: "webhook",
  });
  assert.equal(first.outcome, "atualizado");
  assert.equal(first.order.paymentStatus, "pago");
  assert.equal(first.order.mpPaymentId, "1001");
  assert.equal(first.order.paymentMethod, "Pix");
  assert.equal(first.order.paidAt, "2026-12-16T12:00:00.000Z");

  // Reaplicar a mesma notificação é idempotente.
  const replay = service.applyMercadoPagoPayment(first.order, makePayment({ id: 1001, external_reference: order.id }), {
    source: "webhook",
  });
  assert.equal(replay.outcome, "duplicado");
  assert.equal(replay.order.paymentStatus, "pago");

  // Valor divergente não altera o pedido.
  const wrongAmount = service.applyMercadoPagoPayment(
    first.order,
    makePayment({ id: 1002, external_reference: order.id, transaction_amount: 99.9 }),
    { source: "webhook" },
  );
  assert.equal(wrongAmount.outcome, "divergencia");
  assert.equal(wrongAmount.order.paymentStatus, "pago");
  assert.equal(wrongAmount.order.mpPaymentId, "1001");

  // Outro pagamento aprovado para o mesmo pedido vira conflito, sem sobrescrever o atual.
  const otherPaid = service.applyMercadoPagoPayment(first.order, makePayment({ id: 1003, external_reference: order.id }), {
    source: "webhook",
  });
  assert.equal(otherPaid.outcome, "conflito");
  assert.equal(otherPaid.order.mpPaymentId, "1001");

  // Estorno do mesmo pagamento é aceito e é final.
  const refunded = service.applyMercadoPagoPayment(
    first.order,
    makePayment({ id: 1001, external_reference: order.id, status: "refunded", status_detail: "refunded" }),
    { source: "webhook" },
  );
  assert.equal(refunded.outcome, "atualizado");
  assert.equal(refunded.order.paymentStatus, "estornado");
  const afterRefund = service.applyMercadoPagoPayment(refunded.order, makePayment({ id: 1001, external_reference: order.id }), {
    source: "webhook",
  });
  assert.equal(afterRefund.outcome, "ignorado");
  assert.equal(afterRefund.order.paymentStatus, "estornado");

  const stored = db.findOrderById(order.id);
  assert.equal(stored?.paymentStatus, "estornado");
  const events = db.listPaymentEvents(200).filter((event) => event.orderId === order.id);
  assert.deepEqual(
    events.map((event) => event.outcome).sort(),
    ["atualizado", "atualizado", "conflito", "divergencia", "duplicado", "ignorado"].sort(),
  );
});

test("webhook ignora outros eventos, valida assinatura, é idempotente e trata erros", async () => {
  const order = makeOrder({ paymentFlow: "pix", paymentStatus: "pendente", total: 100 });
  db.insertOrder(order);
  const payment = makePayment({ id: 7001, external_reference: order.id });

  // Evento que não é de pagamento é ignorado sem chamar a API.
  await withFetch(
    () => jsonResponse({}),
    async (calls) => {
      const ignored = await webhook.handleMercadoPagoNotification({
        dataId: "7001",
        type: "merchant_order",
        xSignature: signatureFor("segredo-webhook", "7001", "req-ign", "1704908010"),
        xRequestId: "req-ign",
      });
      assert.equal(ignored.status, 200);
      assert.equal(ignored.body.outcome, "ignorado");
      assert.equal(calls.length, 0);
    },
  );

  // Notificação de pagamento sem data.id é inválida.
  const missing = await webhook.handleMercadoPagoNotification({ type: "payment" });
  assert.equal(missing.status, 400);
  assert.equal(missing.body.outcome, "invalido");

  // Assinatura errada é recusada antes de qualquer consulta.
  await withFetch(
    () => jsonResponse(payment),
    async (calls) => {
      const invalid = await webhook.handleMercadoPagoNotification({
        dataId: "7001",
        queryDataId: "7001",
        type: "payment",
        xSignature: signatureFor("outro-segredo", "7001", "req-1", "1704908010"),
        xRequestId: "req-1",
      });
      assert.equal(invalid.status, 401);
      assert.equal(invalid.body.outcome, "assinatura-invalida");
      assert.equal(calls.length, 0);
    },
  );
  assert.equal(db.findOrderById(order.id)?.paymentStatus, "pendente");
  assert.equal(
    db.listPaymentEvents(200).some((event) => event.mpPaymentId === "7001" && event.outcome === "assinatura-invalida"),
    true,
  );

  // Assinatura válida: consulta o pagamento na API e confirma o pedido.
  await withFetch(
    (url) => {
      if (url === "http://mp.test/v1/payments/7001") return jsonResponse(payment);
      return jsonResponse({ message: "não esperado" }, 500);
    },
    async (calls) => {
      const header = signatureFor("segredo-webhook", "7001", "req-1", "1704908010");
      const ok = await webhook.handleMercadoPagoNotification({
        dataId: "7001",
        queryDataId: "7001",
        type: "payment",
        xSignature: header,
        xRequestId: "req-1",
      });
      assert.equal(ok.status, 200);
      assert.equal(ok.body.outcome, "atualizado");
      assert.equal(calls.length, 1);
      assert.equal(calls[0].url, "http://mp.test/v1/payments/7001");
      assert.equal((calls[0].init?.headers as Record<string, string>).Authorization, "Bearer TEST-token");

      // Reentrega da mesma notificação não altera nada.
      const replay = await webhook.handleMercadoPagoNotification({
        dataId: "7001",
        queryDataId: "7001",
        type: "payment",
        xSignature: header,
        xRequestId: "req-1",
      });
      assert.equal(replay.status, 200);
      assert.equal(replay.body.outcome, "duplicado");
    },
  );
  const paid = db.findOrderById(order.id);
  assert.equal(paid?.paymentStatus, "pago");
  assert.equal(paid?.mpPaymentId, "7001");
  const updatedEvents = db
    .listPaymentEvents(200)
    .filter((event) => event.orderId === order.id && event.outcome === "atualizado");
  assert.equal(updatedEvents.length, 1);

  // Pagamento de pedido inexistente é registrado e respondido com 200 (não adianta reenviar).
  await withFetch(
    () => jsonResponse(makePayment({ id: 7009, external_reference: "ped-inexistente" })),
    async () => {
      const unknown = await webhook.handleMercadoPagoNotification({
        dataId: "7009",
        queryDataId: "7009",
        type: "payment",
        xSignature: signatureFor("segredo-webhook", "7009", "req-9", "1704908010"),
        xRequestId: "req-9",
      });
      assert.equal(unknown.status, 200);
      assert.equal(unknown.body.outcome, "pedido-nao-encontrado");
    },
  );
  assert.equal(
    db
      .listPaymentEvents(200)
      .some((event) => event.orderId === "ped-inexistente" && event.outcome === "pedido-nao-encontrado"),
    true,
  );

  // Falha ao consultar a API devolve 500 para o Mercado Pago tentar de novo.
  await withFetch(
    () => jsonResponse({ message: "instabilidade" }, 503),
    async () => {
      const failed = await webhook.handleMercadoPagoNotification({
        dataId: "7010",
        queryDataId: "7010",
        type: "payment",
        xSignature: signatureFor("segredo-webhook", "7010", "req-10", "1704908010"),
        xRequestId: "req-10",
      });
      assert.equal(failed.status, 500);
      assert.equal(failed.body.outcome, "erro-consulta");
    },
  );
  assert.equal(
    db.listPaymentEvents(200).some((event) => event.mpPaymentId === "7010" && event.outcome === "erro-consulta"),
    true,
  );
});

test("syncOrderPayment concilia Checkout Pro pela referência e Pix pelo id; QR Code do Pix", async () => {
  const checkoutOrder = makeOrder({
    paymentFlow: "checkout_pro",
    paymentStatus: "pendente",
    mpPreferenceId: "pref-1",
    mpInitPoint: "https://mp/checkout",
  });
  db.insertOrder(checkoutOrder);
  await withFetch(
    async (url) => {
      if (url.startsWith("http://mp.test/v1/payments/search?")) {
        assert.match(url, new RegExp(`external_reference=${checkoutOrder.id}`));
        return jsonResponse({
          results: [
            makePayment({
              id: 8001,
              external_reference: checkoutOrder.id,
              payment_method_id: "master",
              payment_type_id: "credit_card",
            }),
          ],
        });
      }
      return jsonResponse({ message: "não esperado" }, 500);
    },
    async () => {
      const synced = await service.syncOrderPayment(checkoutOrder.id, { search: true });
      assert.equal(synced?.paymentStatus, "pago");
      assert.equal(synced?.paymentMethod, "Cartão de crédito");
      assert.equal(synced?.mpPaymentId, "8001");
      assert.equal(synced?.mpPreferenceId, "pref-1");
    },
  );

  const pixOrder = makeOrder({ paymentFlow: "pix", paymentStatus: "pendente", mpPaymentId: "8002" });
  db.insertOrder(pixOrder);
  await withFetch(
    async (url) => {
      if (url === "http://mp.test/v1/payments/8002") {
        return jsonResponse(
          makePayment({ id: 8002, external_reference: pixOrder.id, date_approved: "2026-12-16T13:00:00.000Z" }),
        );
      }
      return jsonResponse({ message: "não esperado" }, 500);
    },
    async () => {
      const synced = await service.syncOrderPayment(pixOrder.id, { search: false });
      assert.equal(synced?.paymentStatus, "pago");
      assert.equal(synced?.paidAt, "2026-12-16T13:00:00.000Z");
    },
  );

  // Falha de rede não quebra a página: devolve o pedido como está.
  const offline = makeOrder({ paymentFlow: "pix", paymentStatus: "pendente", mpPaymentId: "8003" });
  db.insertOrder(offline);
  await withFetch(
    async () => {
      throw new Error("rede caiu");
    },
    async () => {
      const synced = await service.syncOrderPayment(offline.id, { search: false });
      assert.equal(synced?.paymentStatus, "pendente");
    },
  );

  // QR Code Pix do pedido pendente (e nada depois de pago).
  const qrOrder = makeOrder({ paymentFlow: "pix", paymentStatus: "pendente", mpPaymentId: "8004" });
  db.insertOrder(qrOrder);
  await withFetch(
    async (url) => {
      if (url === "http://mp.test/v1/payments/8004") {
        return jsonResponse({
          ...makePayment({
            id: 8004,
            external_reference: qrOrder.id,
            status: "pending",
            status_detail: "pending_waiting_transfer",
            date_approved: null,
          }),
          point_of_interaction: {
            transaction_data: { qr_code: "000201pix", qr_code_base64: "YWJj", ticket_url: "https://mp/ticket" },
          },
        });
      }
      return jsonResponse({ message: "não esperado" }, 500);
    },
    async () => {
      const data = await service.getOrderPixData(qrOrder);
      assert.deepEqual(data, { qr_code: "000201pix", qr_code_base64: "YWJj", ticket_url: "https://mp/ticket" });
    },
  );
  assert.equal(await service.getOrderPixData({ ...qrOrder, paymentStatus: "pago" }), null);
});

test("syncOrderPayment no retorno do Checkout Pro usa o payment_id da URL e cai na busca se não servir", async () => {
  // Retorno do Checkout Pro com payment_id: consulta direta pelo id, sem busca por referência.
  const directOrder = makeOrder({
    paymentFlow: "checkout_pro",
    paymentStatus: "pendente",
    mpPreferenceId: "pref-direct",
    mpInitPoint: "https://mp/checkout",
  });
  db.insertOrder(directOrder);
  await withFetch(
    async (url) => {
      if (url === "http://mp.test/v1/payments/8501") {
        return jsonResponse(makePayment({ id: 8501, external_reference: directOrder.id }));
      }
      return jsonResponse({ message: "não esperado" }, 500);
    },
    async (calls) => {
      const synced = await service.syncOrderPayment(directOrder.id, { search: true, paymentId: "8501" });
      assert.equal(synced?.paymentStatus, "pago");
      assert.equal(synced?.mpPaymentId, "8501");
      assert.deepEqual(
        calls.map((call) => call.url),
        ["http://mp.test/v1/payments/8501"],
      );
    },
  );

  // payment_id de outro pedido não confirma nada: ignora e busca pela referência do pedido.
  const fallbackOrder = makeOrder({
    paymentFlow: "checkout_pro",
    paymentStatus: "pendente",
    mpPreferenceId: "pref-fallback",
    mpInitPoint: "https://mp/checkout",
  });
  db.insertOrder(fallbackOrder);
  await withFetch(
    async (url) => {
      if (url === "http://mp.test/v1/payments/8502") {
        return jsonResponse(makePayment({ id: 8502, external_reference: "ped-outro" }));
      }
      if (url.startsWith("http://mp.test/v1/payments/search?")) {
        assert.match(url, new RegExp(`external_reference=${fallbackOrder.id}`));
        return jsonResponse({ results: [makePayment({ id: 8503, external_reference: fallbackOrder.id })] });
      }
      return jsonResponse({ message: "não esperado" }, 500);
    },
    async (calls) => {
      const synced = await service.syncOrderPayment(fallbackOrder.id, { search: true, paymentId: "8502" });
      assert.equal(synced?.paymentStatus, "pago");
      assert.equal(synced?.mpPaymentId, "8503");
      assert.deepEqual(
        calls.map((call) => call.url.replace(/\?.*$/, "")),
        ["http://mp.test/v1/payments/8502", "http://mp.test/v1/payments/search"],
      );
    },
  );

  // Erro ao consultar o pagamento do retorno (ex.: id inválido) também cai na busca por referência.
  const errorOrder = makeOrder({
    paymentFlow: "checkout_pro",
    paymentStatus: "pendente",
    mpPreferenceId: "pref-error",
    mpInitPoint: "https://mp/checkout",
  });
  db.insertOrder(errorOrder);
  await withFetch(
    async (url) => {
      if (url === "http://mp.test/v1/payments/8504") return jsonResponse({ message: "not found" }, 404);
      if (url.startsWith("http://mp.test/v1/payments/search?")) {
        return jsonResponse({ results: [makePayment({ id: 8505, external_reference: errorOrder.id })] });
      }
      return jsonResponse({ message: "não esperado" }, 500);
    },
    async () => {
      const synced = await service.syncOrderPayment(errorOrder.id, { search: true, paymentId: "8504" });
      assert.equal(synced?.paymentStatus, "pago");
      assert.equal(synced?.mpPaymentId, "8505");
    },
  );
});

test("pedidos online: schema, token, configuração do checkout e faturamento", () => {
  // O checkout só mostra pagamento online com configuração ligada e credenciais presentes.
  assert.deepEqual(db.getCatalog().payments, { online: true, pix: true, card: true });
  db.writePayments({ onlineEnabled: false });
  assert.deepEqual(db.readPayments(), { onlineEnabled: false });
  assert.deepEqual(db.getCatalog().payments, { online: false, pix: false, card: false });
  db.writePayments({ onlineEnabled: true });

  const savedPublic = process.env.MERCADOPAGO_PUBLIC_KEY;
  delete process.env.MERCADOPAGO_PUBLIC_KEY;
  assert.deepEqual(db.getCatalog().payments, { online: true, pix: true, card: false });
  process.env.MERCADOPAGO_PUBLIC_KEY = savedPublic;

  const savedToken = process.env.MERCADOPAGO_ACCESS_TOKEN;
  delete process.env.MERCADOPAGO_ACCESS_TOKEN;
  assert.deepEqual(db.getCatalog().payments, { online: false, pix: false, card: false });
  process.env.MERCADOPAGO_ACCESS_TOKEN = savedToken;
  assert.deepEqual(db.getCatalog().payments, { online: true, pix: true, card: true });

  // Persistência dos campos de pagamento e COALESCE nas atualizações parciais.
  const order = makeOrder({
    paymentFlow: "checkout_pro",
    paymentStatus: "pendente",
    mpPreferenceId: "pref-9",
    mpInitPoint: "https://mp/init",
    publicToken: "tok-9",
    customerEmail: "comprador@teste.com",
  });
  db.insertOrder(order);
  db.updateOrderPreference(order.id, "pref-9b", "https://mp/init-2");
  db.updateOrderPayment(order.id, {
    paymentStatus: "pago",
    paymentMethod: "Pix",
    paymentDetail: "accredited",
    mpPaymentId: "9100",
    paidAt: "2026-12-16T12:00:00.000Z",
  });
  const loaded = db.findOrderById(order.id);
  assert.equal(loaded?.paymentFlow, "checkout_pro");
  assert.equal(loaded?.paymentStatus, "pago");
  assert.equal(loaded?.paymentMethod, "Pix");
  assert.equal(loaded?.paymentDetail, "accredited");
  assert.equal(loaded?.mpPaymentId, "9100");
  assert.equal(loaded?.mpPreferenceId, "pref-9b");
  assert.equal(loaded?.mpInitPoint, "https://mp/init-2");
  assert.equal(loaded?.publicToken, "tok-9");
  assert.equal(loaded?.customerEmail, "comprador@teste.com");
  assert.equal(loaded?.paidAt, "2026-12-16T12:00:00.000Z");

  db.updateOrderPayment(order.id, { paymentStatus: "estornado", paymentDetail: "refunded" });
  const refunded = db.findOrderById(order.id);
  assert.equal(refunded?.mpPaymentId, "9100");
  assert.equal(refunded?.paymentMethod, "Pix");
  assert.equal(refunded?.paidAt, "2026-12-16T12:00:00.000Z");
  assert.equal(refunded?.paymentStatus, "estornado");

  // Token público protege a página e a consulta do pedido.
  assert.equal(service.verifyOrderToken(loaded, "tok-9"), true);
  assert.equal(service.verifyOrderToken(loaded, "errado"), false);
  assert.equal(service.verifyOrderToken(loaded, ""), false);
  assert.equal(service.verifyOrderToken(undefined, "tok-9"), false);
  const freshToken = service.newOrderToken();
  assert.ok(freshToken.length >= 20);
  assert.notEqual(service.newOrderToken(), freshToken);

  // Faturamento: só pedidos manuais (sem paymentStatus) e pagos entram; cancelado e pendente não.
  const before = db.salesReport(7);
  const manual = makeOrder({
    payment: "Pix",
    paymentFlow: undefined,
    paymentStatus: undefined,
    publicToken: undefined,
    subtotal: 50,
    total: 50,
  });
  const pendingOnline = makeOrder({ subtotal: 100, total: 100, paymentStatus: "pendente" });
  const paidOnline = makeOrder({ subtotal: 200, total: 200, paymentStatus: "pago", mpPaymentId: "9200" });
  const cancelledPaid = makeOrder({ subtotal: 300, total: 300, paymentStatus: "pago", status: "cancelado" });
  const refundedOnline = makeOrder({ subtotal: 400, total: 400, paymentStatus: "estornado" });
  for (const item of [manual, pendingOnline, paidOnline, cancelledPaid, refundedOnline]) db.insertOrder(item);
  const after = db.salesReport(7);
  assert.equal(after.week.revenue - before.week.revenue, 250);
  assert.equal(after.week.orders - before.week.orders, 2);
  assert.equal(after.counts.novo - before.counts.novo, 4);
  assert.equal(after.counts.cancelado - before.counts.cancelado, 1);
});
