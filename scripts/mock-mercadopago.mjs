// Simulador local da API do Mercado Pago — SOMENTE para desenvolvimento e testes, nunca em produção.
//
// Uso:
//   node scripts/mock-mercadopago.mjs
//
// Variáveis de ambiente do dev server (local):
//   MERCADOPAGO_ACCESS_TOKEN=TEST-local
//   MERCADOPAGO_PUBLIC_KEY=TEST-local        (opcional; sem ela o cartão transparente não aparece)
//   MERCADOPAGO_WEBHOOK_SECRET=segredo-local
//   MERCADOPAGO_API_BASE=http://127.0.0.1:4010
//   SITE_URL=http://localhost:3000
//
// O simulador guarda pagamentos em memória, devolve links de Checkout Pro apontando para /mock-checkout e
// envia o webhook assinado (x-signature) para a notification_url recebida na criação do pagamento.
// Para simular a confirmação de um Pix/cartão criado, chame:
//   POST http://127.0.0.1:4010/mock/pay/<paymentId>?status=approved   (também aceita rejected, in_process, refunded, cancelled)
// Tokens de cartão começando com "reject" são recusados e com "pending" ficam em processamento.
import { createHmac, randomUUID } from "node:crypto";
import http from "node:http";

const PORT = Number(process.env.MOCK_MP_PORT || 4010);
const HOST = process.env.MOCK_MP_HOST || "127.0.0.1";
const SECRET = process.env.MERCADOPAGO_WEBHOOK_SECRET || "";
const PUBLIC_URL = (process.env.MOCK_MP_PUBLIC_URL || `http://127.0.0.1:${PORT}`).replace(/\/+$/, "");

const payments = new Map();
const preferences = new Map();
let nextPaymentId = 7000;
let nextPreferenceId = 1;
let nextRefundId = 1;

const PIX_PNG_BASE64 =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=";

const STATUS_DETAIL = {
  approved: "accredited",
  rejected: "cc_rejected_insufficient_amount",
  pending: "pending_waiting_transfer",
  in_process: "pending_contingency",
  refunded: "refunded",
  cancelled: "cancelled",
  in_mediation: "in_mediation",
  charged_back: "charged_back",
};

function json(res, status, body) {
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "access-control-allow-origin": "*",
    "access-control-allow-headers": "content-type, authorization, x-idempotency-key",
    "access-control-allow-methods": "GET, POST, PUT, OPTIONS",
  });
  res.end(JSON.stringify(body));
}

function html(res, status, body) {
  res.writeHead(status, { "content-type": "text/html; charset=utf-8" });
  res.end(body);
}

async function readBody(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const raw = Buffer.concat(chunks).toString("utf8");
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function publicPayment(payment) {
  const copy = { ...payment };
  delete copy.notification_url;
  delete copy.back_urls;
  return copy;
}

function paymentType(methodId) {
  if (methodId === "pix") return "bank_transfer";
  if (methodId === "boleto" || methodId === "bolbradesco" || methodId === "pagofacil") return "ticket";
  return "credit_card";
}

function createPayment(body) {
  const id = nextPaymentId++;
  const methodId = String(body.payment_method_id || (body.token ? "master" : "pix"));
  const hasToken = Boolean(body.token);
  const token = String(body.token || "");
  let status = "pending";
  let statusDetail = "pending_waiting_transfer";
  if (hasToken) {
    if (token.startsWith("reject")) {
      status = "rejected";
      statusDetail = "cc_rejected_insufficient_amount";
    } else if (token.startsWith("pending")) {
      status = "in_process";
      statusDetail = "pending_contingency";
    } else {
      status = "approved";
      statusDetail = "accredited";
    }
  } else if (methodId !== "pix") {
    statusDetail = "pending_waiting_payment";
  }

  const payment = {
    id,
    status,
    status_detail: statusDetail,
    external_reference: body.external_reference ?? null,
    transaction_amount: Number(body.transaction_amount) || 15,
    currency_id: "BRL",
    payment_method_id: methodId,
    payment_type_id: paymentType(methodId),
    date_approved: status === "approved" ? new Date().toISOString() : null,
    metadata: body.metadata ?? {},
    notification_url: body.notification_url || "",
    back_urls: body.back_urls || null,
  };
  if (methodId === "pix") {
    payment.point_of_interaction = {
      transaction_data: {
        qr_code: `MOCKPIX-${id}-${payment.external_reference ?? "pedido"}`,
        qr_code_base64: PIX_PNG_BASE64,
        ticket_url: `${PUBLIC_URL}/mock-ticket/${id}`,
      },
    };
  }
  if (payment.status !== "approved") payment.date_approved = null;
  payments.set(id, payment);
  return payment;
}

function setPaymentStatus(payment, status) {
  payment.status = status;
  payment.status_detail = STATUS_DETAIL[status] || status;
  payment.date_approved = status === "approved" ? payment.date_approved || new Date().toISOString() : null;
  return payment;
}

async function sendWebhook(payment) {
  if (!payment.notification_url) return null;
  const requestId = randomUUID();
  const ts = String(Math.floor(Date.now() / 1000));
  const dataId = String(payment.id);
  const headers = { "content-type": "application/json", "x-request-id": requestId };
  if (SECRET) {
    const manifest = `id:${dataId.toLowerCase()};request-id:${requestId};ts:${ts};`;
    headers["x-signature"] = `ts=${ts},v1=${createHmac("sha256", SECRET).update(manifest).digest("hex")}`;
  }
  try {
    const target = new URL(payment.notification_url);
    target.searchParams.set("data.id", dataId);
    target.searchParams.set("type", "payment");
    const response = await fetch(target, {
      method: "POST",
      headers,
      body: JSON.stringify({
        id: Date.now(),
        live_mode: false,
        type: "payment",
        action: "payment.updated",
        data: { id: dataId },
      }),
    });
    const body = await response.json().catch(() => null);
    return { status: response.status, body };
  } catch (error) {
    return { status: 0, error: error instanceof Error ? error.message : String(error) };
  }
}

function checkoutPage(pref) {
  const buttons = [
    { action: "pix", label: "Pagar com Pix (aprovado)", primary: true },
    { action: "card", label: "Pagar com cartão (aprovado)" },
    { action: "card_rejected", label: "Cartão recusado" },
    { action: "boleto", label: "Boleto pendente" },
  ];
  return `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Checkout Mercado Pago (simulador)</title>
<style>
  body{margin:0;font-family:system-ui,sans-serif;background:#eef3fb;color:#102650;display:grid;place-items:center;min-height:100vh;padding:24px}
  main{background:#fff;border-radius:20px;padding:28px;max-width:420px;width:100%;box-shadow:0 14px 40px rgb(16 38 82/.14)}
  h1{font-size:20px;margin:0 0 6px}p{color:#5b6b88;font-size:14px;line-height:1.5;margin:0 0 18px}
  button{display:block;width:100%;min-height:46px;border-radius:8px;border:1px solid #1f4fd1;background:#fff;color:#1f4fd1;font-weight:700;font-size:14px;margin-top:10px;cursor:pointer}
  button.primary{background:#1f4fd1;color:#fff}
  code{font-size:11px;color:#5b6b88;word-break:break-all}
</style></head><body><main>
  <h1>Mercado Pago — simulador local</h1>
  <p>Esta é a página de Checkout Pro do simulador. Escolha um resultado para o pedido e o webhook assinado será enviado para a loja.</p>
  <p><code>Preferência: ${pref.id}</code><br><code>Pedido: ${pref.external_reference}</code></p>
  <form method="post" action="/mock-checkout/pay">
    <input type="hidden" name="pref" value="${pref.id}">
    ${buttons.map((b) => `<button class="${b.primary ? "primary" : ""}" name="action" value="${b.action}">${b.label}</button>`).join("\n    ")}
  </form>
</main></body></html>`;
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || "/", `http://${req.headers.host || `${HOST}:${PORT}`}`);
  const method = req.method || "GET";

  if (method === "OPTIONS") {
    json(res, 204, {});
    return;
  }

  try {
    // --- API do Mercado Pago (subconjunto usado pela loja) ---
    if (url.pathname === "/users/me" && method === "GET") {
      const auth = req.headers.authorization || "";
      if (!auth.startsWith("Bearer ") || auth.length < 10) {
        json(res, 401, { message: "Invalid access token" });
        return;
      }
      json(res, 200, { id: 1, nickname: "CONTA_TESTE_NARDO", email: "teste@nardoevera.local" });
      return;
    }

    if (url.pathname === "/checkout/preferences" && method === "POST") {
      const body = await readBody(req);
      const id = `mock-pref-${nextPreferenceId++}`;
      const pref = {
        id,
        external_reference: body.external_reference ?? null,
        notification_url: body.notification_url || "",
        back_urls: body.back_urls || {},
        items: body.items || [],
      };
      preferences.set(id, pref);
      const link = `${PUBLIC_URL}/mock-checkout?pref=${encodeURIComponent(id)}`;
      json(res, 201, { id, init_point: link, sandbox_init_point: link });
      return;
    }

    if (url.pathname === "/v1/payments/search" && method === "GET") {
      const reference = url.searchParams.get("external_reference");
      const results = [...payments.values()]
        .filter((payment) => !reference || String(payment.external_reference) === reference)
        .sort((a, b) => b.id - a.id)
        .map(publicPayment);
      json(res, 200, { results, paging: { total: results.length } });
      return;
    }

    if (url.pathname === "/v1/payments" && method === "POST") {
      const body = await readBody(req);
      if (!body.external_reference || !Number(body.transaction_amount)) {
        json(res, 400, { message: "external_reference e transaction_amount são obrigatórios" });
        return;
      }
      const payment = createPayment(body);
      json(res, 201, publicPayment(payment));
      return;
    }

    const paymentMatch = url.pathname.match(/^\/v1\/payments\/(\d+)$/);
    if (paymentMatch) {
      const payment = payments.get(Number(paymentMatch[1]));
      if (!payment) {
        json(res, 404, { message: "Payment not found" });
        return;
      }
      if (method === "GET") {
        json(res, 200, publicPayment(payment));
        return;
      }
      if (method === "PUT") {
        const body = await readBody(req);
        if (body.status) setPaymentStatus(payment, String(body.status));
        json(res, 200, publicPayment(payment));
        return;
      }
    }

    const refundMatch = url.pathname.match(/^\/v1\/payments\/(\d+)\/refunds$/);
    if (refundMatch && method === "POST") {
      const payment = payments.get(Number(refundMatch[1]));
      if (!payment) {
        json(res, 404, { message: "Payment not found" });
        return;
      }
      if (payment.status !== "approved") {
        json(res, 400, { message: "Only approved payments can be refunded" });
        return;
      }
      setPaymentStatus(payment, "refunded");
      json(res, 201, { id: nextRefundId++, payment_id: payment.id, amount: payment.transaction_amount, status: "approved" });
      return;
    }

    // --- Páginas e controles do simulador ---
    if (url.pathname === "/mock-checkout" && method === "GET") {
      const pref = preferences.get(url.searchParams.get("pref") || "");
      if (!pref) {
        html(res, 404, "<h1>Preferência simulada não encontrada</h1>");
        return;
      }
      html(res, 200, checkoutPage(pref));
      return;
    }

    if (url.pathname === "/mock-checkout/pay" && method === "POST") {
      const chunks = [];
      for await (const chunk of req) chunks.push(chunk);
      const form = new URLSearchParams(Buffer.concat(chunks).toString("utf8"));
      const pref = preferences.get(form.get("pref") || "");
      if (!pref) {
        html(res, 404, "<h1>Preferência simulada não encontrada</h1>");
        return;
      }
      const action = form.get("action") || "pix";
      const methodId = action === "pix" ? "pix" : action === "boleto" ? "boleto" : "master";
      const payment = createPayment({
        external_reference: pref.external_reference,
        transaction_amount: (pref.items || []).reduce(
          (sum, item) => sum + (Number(item.unit_price) || 0) * (Number(item.quantity) || 1),
          0,
        ) || 1,
        payment_method_id: methodId,
        ...(action === "card" ? { token: "approved-mock-token" } : {}),
        ...(action === "card_rejected" ? { token: "reject-mock-token" } : {}),
        notification_url: pref.notification_url,
      });
      // No simulador, "Pagar com Pix" representa um Pix já confirmado pelo banco (o Pix transparente real nasce pendente).
      if (action === "pix") setPaymentStatus(payment, "approved");
      if (action === "card_rejected") setPaymentStatus(payment, "rejected");
      await sendWebhook(payment);
      const back =
        payment.status === "approved"
          ? pref.back_urls?.success
          : payment.status === "rejected"
            ? pref.back_urls?.failure
            : pref.back_urls?.pending;
      res.writeHead(303, { Location: back || "/mock-checkout?pref=" + encodeURIComponent(pref.id) });
      res.end();
      return;
    }

    const payMatch = url.pathname.match(/^\/mock\/pay\/(\d+)$/);
    if (payMatch && (method === "POST" || method === "GET")) {
      const payment = payments.get(Number(payMatch[1]));
      if (!payment) {
        json(res, 404, { ok: false, error: "Pagamento simulado não encontrado." });
        return;
      }
      const body = method === "POST" ? await readBody(req) : {};
      const status = String(body.status || url.searchParams.get("status") || "approved");
      if (!STATUS_DETAIL[status]) {
        json(res, 400, { ok: false, error: `Status inválido: ${status}` });
        return;
      }
      setPaymentStatus(payment, status);
      const webhookResult = await sendWebhook(payment);
      json(res, 200, { ok: true, payment: publicPayment(payment), webhook: webhookResult });
      return;
    }

    if (url.pathname === "/mock/payments" && method === "GET") {
      json(res, 200, { payments: [...payments.values()].map(publicPayment) });
      return;
    }

    const ticketMatch = url.pathname.match(/^\/mock-ticket\/(\d+)$/);
    if (ticketMatch && method === "GET") {
      html(
        res,
        200,
        `<h1>Pagamento simulado #${ticketMatch[1]}</h1><p>Use <code>POST /mock/pay/${ticketMatch[1]}?status=approved</code> para confirmar.</p>`,
      );
      return;
    }

    json(res, 404, { message: "Rota não encontrada no simulador do Mercado Pago." });
  } catch (error) {
    json(res, 500, { message: error instanceof Error ? error.message : "Erro no simulador." });
  }
});

server.listen(PORT, HOST, () => {
  console.log(`Simulador do Mercado Pago ouvindo em ${PUBLIC_URL} (webhook secret: ${SECRET ? "configurado" : "vazio"})`);
});
