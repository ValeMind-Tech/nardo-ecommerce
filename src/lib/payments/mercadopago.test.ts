import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";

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

function bodyOf(call: FetchCall | undefined): Record<string, unknown> {
  assert.ok(call?.init?.body);
  return JSON.parse(String(call.init.body)) as Record<string, unknown>;
}

function headersOf(call: FetchCall | undefined): Record<string, string> {
  return (call?.init?.headers ?? {}) as Record<string, string>;
}

test("configuração lê credenciais e identifica modo teste/produção", async () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "nv-mp-config-"));
  process.env.DATA_DIR = dir;
  const configModule = await import("./config.ts");
  const saved = {
    token: process.env.MERCADOPAGO_ACCESS_TOKEN,
    publicKey: process.env.MERCADOPAGO_PUBLIC_KEY,
    secret: process.env.MERCADOPAGO_WEBHOOK_SECRET,
    base: process.env.MERCADOPAGO_API_BASE,
  };
  try {
    delete process.env.MERCADOPAGO_ACCESS_TOKEN;
    delete process.env.MERCADOPAGO_PUBLIC_KEY;
    delete process.env.MERCADOPAGO_WEBHOOK_SECRET;
    delete process.env.MERCADOPAGO_API_BASE;

    assert.equal(configModule.isMercadoPagoConfigured(), false);
    assert.equal(configModule.isMercadoPagoCardConfigured(), false);

    process.env.MERCADOPAGO_ACCESS_TOKEN = "TEST-123";
    process.env.MERCADOPAGO_API_BASE = "https://mock.local///";
    const testConfig = configModule.getMercadoPagoConfig();
    assert.equal(testConfig.apiBase, "https://mock.local");
    assert.equal(configModule.isMercadoPagoConfigured(testConfig), true);
    assert.equal(configModule.isMercadoPagoCardConfigured(testConfig), false);
    assert.equal(configModule.mercadoPagoMode(testConfig), "test");

    process.env.MERCADOPAGO_PUBLIC_KEY = "TEST-pub";
    process.env.MERCADOPAGO_ACCESS_TOKEN = "APP_USR-abc";
    process.env.MERCADOPAGO_WEBHOOK_SECRET = "segredo";
    const prodConfig = configModule.getMercadoPagoConfig();
    assert.equal(configModule.isMercadoPagoCardConfigured(prodConfig), true);
    assert.equal(configModule.mercadoPagoMode(prodConfig), "production");
    assert.equal(prodConfig.webhookSecret, "segredo");
  } finally {
    for (const [key, value] of [
      ["MERCADOPAGO_ACCESS_TOKEN", saved.token],
      ["MERCADOPAGO_PUBLIC_KEY", saved.publicKey],
      ["MERCADOPAGO_WEBHOOK_SECRET", saved.secret],
      ["MERCADOPAGO_API_BASE", saved.base],
    ] as const) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
    try {
      rmSync(dir, { recursive: true, force: true });
    } catch {
      // Banco temporário no Windows pode continuar aberto; a pasta é descartável.
    }
  }
});

test("Chamadas ao Mercado Pago: preferência, Pix, cartão, busca, cancelamento, estorno e conexão", async () => {
  const mp = await import("./mercadopago.ts");
  const config = {
    accessToken: "TEST-token",
    publicKey: "TEST-public",
    webhookSecret: "segredo",
    apiBase: "http://mp.test",
  };
  const order = {
    id: "ped-1",
    publicToken: "tok-1",
    customerEmail: "cliente@teste.com",
    total: 59.9,
    items: [
      {
        productId: "nv-1",
        name: "Película 3D",
        variant: "Padrão",
        quantity: 2,
        unitPrice: 29.95,
        lineTotal: 59.9,
      },
    ],
  };

  // Checkout Pro: sempre init_point (o sandbox_init_point foi descontinuado), inclusive com token TEST-, e envia auto_return em HTTPS.
  await withFetch(
    () =>
      jsonResponse({
        id: "pref-1",
        init_point: "https://www.mercadopago.com.br/checkout/v1/redirect?pref=prod",
        sandbox_init_point: "https://sandbox.mercadopago.com.br/checkout/v1/redirect?pref=test",
      }),
    async (calls) => {
      const result = await mp.createMercadoPagoPreference(order, "https://loja.test/", config);
      assert.deepEqual(result, {
        preferenceId: "pref-1",
        initPoint: "https://www.mercadopago.com.br/checkout/v1/redirect?pref=prod",
      });
      const call = calls[0];
      assert.equal(call.url, "http://mp.test/checkout/preferences");
      assert.equal(call.init?.method, "POST");
      assert.equal(headersOf(call).Authorization, "Bearer TEST-token");
      assert.equal(headersOf(call)["X-Idempotency-Key"], "pref-ped-1");
      const body = bodyOf(call);
      assert.equal(body.external_reference, "ped-1");
      assert.equal(body.notification_url, "https://loja.test/api/payments/mercadopago/webhook");
      assert.equal(body.auto_return, "approved");
      assert.deepEqual(body.back_urls, {
        success: "https://loja.test/pedido/ped-1?token=tok-1",
        pending: "https://loja.test/pedido/ped-1?token=tok-1",
        failure: "https://loja.test/pedido/ped-1?token=tok-1",
      });
      assert.equal((body.items as Array<{ unit_price: number }>)[0].unit_price, 29.95);
    },
  );

  // Com credenciais APP_USR também usa init_point; em HTTP local não envia auto_return.
  await withFetch(
    () =>
      jsonResponse({
        id: "pref-2",
        init_point: "https://www.mercadopago.com.br/checkout/v1/redirect?pref=prod",
        sandbox_init_point: "https://sandbox.mercadopago.com.br/checkout/v1/redirect?pref=test",
      }),
    async (calls) => {
      const prod = await mp.createMercadoPagoPreference(order, "http://localhost:3010", {
        ...config,
        accessToken: "APP_USR-prod",
      });
      assert.equal(prod.initPoint, "https://www.mercadopago.com.br/checkout/v1/redirect?pref=prod");
      assert.equal(bodyOf(calls[0]).auto_return, undefined);
    },
  );

  // Erro do Mercado Pago vira mensagem legível.
  await withFetch(
    () => jsonResponse({ message: "Invalid access token", cause: [{ description: "token inválido" }] }, 401),
    async () => {
      await assert.rejects(
        () => mp.createMercadoPagoPreference(order, "https://loja.test", config),
        /Mercado Pago \(401\): Invalid access token — token inválido/,
      );
    },
  );

  // Pix transparente: envia o pagamento e devolve o QR Code.
  await withFetch(
    () =>
      jsonResponse({
        id: 7001,
        status: "pending",
        status_detail: "pending_waiting_transfer",
        transaction_amount: 59.9,
        currency_id: "BRL",
        external_reference: "ped-1",
        payment_method_id: "pix",
        payment_type_id: "bank_transfer",
        point_of_interaction: {
          transaction_data: {
            qr_code: "00020126580014br.gov.bcb.pix",
            qr_code_base64: "aW1hZ2Vt",
            ticket_url: "https://www.mercadopago.com.br/payments/7001/ticket",
          },
        },
      }),
    async (calls) => {
      const payment = await mp.createMercadoPagoPixPayment(order, "https://loja.test", config);
      assert.equal(payment.id, 7001);
      assert.equal(payment.point_of_interaction?.transaction_data?.qr_code, "00020126580014br.gov.bcb.pix");
      const call = calls[0];
      assert.equal(call.url, "http://mp.test/v1/payments");
      assert.equal(headersOf(call)["X-Idempotency-Key"], "pix-ped-1");
      const body = bodyOf(call);
      assert.equal(body.payment_method_id, "pix");
      assert.equal(body.transaction_amount, 59.9);
      assert.equal(body.external_reference, "ped-1");
      assert.equal(body.notification_url, "https://loja.test/api/payments/mercadopago/webhook");
      assert.deepEqual(body.payer, { email: "cliente@teste.com" });
    },
  );

  // Cartão transparente: ignora qualquer valor do cliente e usa o total do pedido; envia token e parcelas.
  await withFetch(
    () =>
      jsonResponse({
        id: 7002,
        status: "approved",
        status_detail: "accredited",
        transaction_amount: 59.9,
        currency_id: "BRL",
        external_reference: "ped-1",
        payment_method_id: "master",
        payment_type_id: "credit_card",
        date_approved: "2026-12-16T12:00:00.000Z",
      }),
    async (calls) => {
      const payment = await mp.createMercadoPagoCardPayment(
        { id: "ped-1", total: 59.9, customerEmail: "" },
        {
          token: "card-token-xyz",
          paymentMethodId: "master",
          installments: 3,
          issuerId: "303",
          processingMode: "aggregator",
          paymentMethodOptionId: "opt_1",
          payer: { email: "outro@teste.com", identification: { type: "CPF", number: "12345678909" } },
        },
        "https://loja.test",
        config,
      );
      assert.equal(payment.status, "approved");
      const call = calls[0];
      assert.equal(call.url, "http://mp.test/v1/payments");
      assert.match(headersOf(call)["X-Idempotency-Key"], /^card-ped-1-[0-9a-f]{16}$/);
      const body = bodyOf(call);
      assert.equal(body.token, "card-token-xyz");
      assert.equal(body.payment_method_id, "master");
      assert.equal(body.installments, 3);
      assert.equal(body.issuer_id, 303);
      assert.equal(body.transaction_amount, 59.9);
      assert.equal(body.processing_mode, "aggregator");
      assert.equal(body.payment_method_option_id, "opt_1");
      assert.equal(body.external_reference, "ped-1");
      assert.deepEqual(body.payer, {
        email: "outro@teste.com",
        identification: { type: "CPF", number: "12345678909" },
      });

      await assert.rejects(
        () =>
          mp.createMercadoPagoCardPayment(
            { id: "ped-1", total: 59.9, customerEmail: "" },
            { token: "t", paymentMethodId: "visa", installments: 1 },
            "https://loja.test",
            config,
          ),
        /Informe um e-mail/,
      );
    },
  );

  // Busca por referência, consulta, cancelamento, estorno e teste de conexão.
  await withFetch(
    (url, init) => {
      if (url.startsWith("http://mp.test/v1/payments/search?")) {
        return jsonResponse({ results: [{ id: 9001, status: "approved", external_reference: "ped-1" }] });
      }
      if (url === "http://mp.test/v1/payments/9001/refunds") {
        return jsonResponse({ id: 555, status: "approved" }, 201);
      }
      if (url === "http://mp.test/v1/payments/9001" && init?.method === "PUT") {
        return jsonResponse({ id: 9001, status: "cancelled", external_reference: "ped-1", transaction_amount: 59.9 });
      }
      if (url === "http://mp.test/v1/payments/9001") {
        return jsonResponse({ id: 9001, status: "approved", external_reference: "ped-1", transaction_amount: 59.9 });
      }
      if (url === "http://mp.test/users/me") {
        return jsonResponse({ nickname: "NARDO_VERA", email: "conta@teste.com" });
      }
      return jsonResponse({ message: "não esperado" }, 500);
    },
    async (calls) => {
      const results = await mp.searchMercadoPagoPayments("ped-1", config);
      assert.equal(results.length, 1);
      assert.match(calls[0].url, /external_reference=ped-1/);

      const payment = await mp.getMercadoPagoPayment("9001", config);
      assert.equal(payment.status, "approved");

      const refund = await mp.refundMercadoPagoPayment("9001", config);
      assert.deepEqual(refund, { id: "555", status: "approved" });

      const cancelled = await mp.cancelMercadoPagoPayment("9001", config);
      assert.equal(cancelled.status, "cancelled");
      const cancelCall = calls.find((call) => call.init?.method === "PUT");
      assert.equal(bodyOf(cancelCall).status, "cancelled");

      const account = await mp.testMercadoPagoConnection(config);
      assert.deepEqual(account, { nickname: "NARDO_VERA", email: "conta@teste.com" });
    },
  );
});
