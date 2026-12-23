import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { before, describe, it } from "node:test";

// Banco temporário e dados fictícios.
process.env.DATA_DIR = mkdtempSync(path.join(tmpdir(), "nv-pedidos-test-"));
process.env.SITE_URL = "https://loja.exemplo.test";

const db = await import("./db.ts");
const orders = await import("./customer-orders.ts");
const auth = await import("./customer-auth.ts");

const ORIGIN = "https://loja.exemplo.test";
const ON = { CUSTOMER_AREA_ENABLED: "1" };

function customer(id: string) {
  db.getDb()
    .prepare("INSERT INTO customers (id, email, name, password_hash, email_verified_at, created_at, updated_at) VALUES (?, ?, 'Teste', 'x', 1, 1, 1)")
    .run(id, `${id}@exemplo.test`);
}

function order(id: string, createdAt: string, who: string | null, extra: Partial<import("./db.ts").Order> = {}) {
  db.insertOrder(
    {
      id,
      createdAt,
      customerName: "Fulana",
      customerPhone: "31999990000",
      city: "Cidade/MG",
      address: "Rua Exemplo, 1",
      fulfillment: "delivery",
      payment: "Pix",
      notes: "sem cebola",
      discount: 5,
      subtotal: 105,
      total: 100,
      status: "novo",
      items: [
        { productId: "p1", name: "Produto A", variant: "Padrão", quantity: 2, unitPrice: 40, lineTotal: 80 },
        { productId: "p2", name: "Produto B", variant: "Padrão", quantity: 1, unitPrice: 25, lineTotal: 25 },
      ],
      ...extra,
    },
    who,
  );
}

describe("meus pedidos", () => {
  before(() => {
    customer("c1");
    customer("c2");
    order("o1", "2026-01-01T10:00:00.000Z", "c1");
    order("o2", "2026-01-03T10:00:00.000Z", "c1", { couponCode: "PROMO", status: "concluido" });
    order("o3", "2026-01-02T10:00:00.000Z", "c1");
    order("o4", "2026-01-04T10:00:00.000Z", "c2");
    order("g1", "2026-01-05T10:00:00.000Z", null);
  });

  it("lista só os pedidos do cliente, mais recentes primeiro, com total e itens", () => {
    const list = orders.listCustomerOrders("c1");
    assert.deepEqual(list.orders.map((o) => o.id), ["o2", "o3", "o1"]);
    assert.equal(list.total, 3);
    assert.equal(list.orders[0].itemCount, 3);
    assert.equal(list.orders[0].statusLabel, "Concluído");
    assert.equal(list.orders[1].statusLabel, "Recebido");
    assert.equal(list.orders[0].total, 100);
  });

  it("pagina sem repetir nem perder pedidos", () => {
    const first = orders.listCustomerOrders("c1", 1, 2);
    const second = orders.listCustomerOrders("c1", 2, 2);
    assert.deepEqual(first.orders.map((o) => o.id), ["o2", "o3"]);
    assert.deepEqual(second.orders.map((o) => o.id), ["o1"]);
    assert.equal(first.totalPages, 2);
    assert.deepEqual(orders.listCustomerOrders("c1", 3, 2).orders, []);
  });

  it("valida os parâmetros de página", () => {
    assert.equal(orders.pageQuerySchema.safeParse({ page: "0" }).success, false);
    assert.equal(orders.pageQuerySchema.safeParse({ pageSize: "51" }).success, false);
    assert.equal(orders.pageQuerySchema.safeParse({ page: "abc" }).success, false);
    assert.deepEqual(orders.pageQuerySchema.parse({}), { page: 1, pageSize: 10 });
  });

  it("o detalhe traz itens, cupom, entrega e endereço", () => {
    const detail = orders.getCustomerOrder("c1", "o2");
    assert.ok(detail);
    assert.equal(detail.couponCode, "PROMO");
    assert.equal(detail.discount, 5);
    assert.equal(detail.fulfillment, "delivery");
    assert.equal(detail.address, "Rua Exemplo, 1");
    assert.equal(detail.items.length, 2);
    assert.equal(detail.items[0].lineTotal, 80);
  });

  it("o detalhe não expõe campos internos", () => {
    const detail = orders.getCustomerOrder("c1", "o1") as unknown as Record<string, unknown>;
    const keys = Object.keys(detail).join(",");
    assert.ok(!/customer_id|customerId|ip|internal|password/i.test(keys), keys);
  });

  it("pedido de outro cliente, de convidado ou inexistente: mesmo resultado (null)", () => {
    assert.equal(orders.getCustomerOrder("c1", "o4"), null);
    assert.equal(orders.getCustomerOrder("c1", "g1"), null);
    assert.equal(orders.getCustomerOrder("c1", "nao-existe"), null);
    assert.equal(orders.getCustomerOrder("c2", "o1"), null);
    assert.equal(orders.listCustomerOrders("c2").total, 1);
  });

  it("vínculo do pedido: só com área ligada, sessão válida e Origin do site", () => {
    const token = auth.createCustomerSession("c1", false);
    assert.equal(orders.customerForOrder(token, ORIGIN, ON), "c1");
    assert.equal(orders.customerForOrder(token, ORIGIN, {}), null, "área desligada");
    assert.equal(orders.customerForOrder(token, "https://outro.exemplo.test", ON), null, "origem de outro site");
    assert.equal(orders.customerForOrder(token, null, ON), null, "sem Origin");
    assert.equal(orders.customerForOrder("token-falso", ORIGIN, ON), null);
    assert.equal(orders.customerForOrder(undefined, ORIGIN, ON), null);
  });

  it("pedido de convidado continua sem cliente e o cliente apagado não apaga o pedido", () => {
    const row = db.getDb().prepare("SELECT customer_id FROM orders WHERE id = 'g1'").get() as { customer_id: string | null };
    assert.equal(row.customer_id, null);
    customer("c3");
    order("o5", "2026-01-06T10:00:00.000Z", "c3");
    db.getDb().prepare("DELETE FROM customers WHERE id = 'c3'").run();
    const kept = db.getDb().prepare("SELECT customer_id FROM orders WHERE id = 'o5'").get() as { customer_id: string | null };
    assert.equal(kept.customer_id, null);
  });

  it("mantém o vínculo do pedido ao atualizar o pagamento e expõe apenas o status", () => {
    customer("cliente-pagamento");
    order("pedido-online", "2026-01-07T10:00:00Z", "cliente-pagamento", {
      paymentFlow: "pix", paymentStatus: "pendente", publicToken: "token-publico-para-o-pagamento",
    });
    assert.equal(orders.listCustomerOrders("cliente-pagamento").orders[0]?.paymentStatus, "pendente");

    db.updateOrderPayment("pedido-online", { paymentStatus: "pago", mpPaymentId: "mp-interno", paidAt: "2026-01-07T10:01:00Z" });

    const detail = orders.getCustomerOrder("cliente-pagamento", "pedido-online");
    assert.equal(detail?.paymentStatus, "pago");
    assert.equal(orders.listCustomerOrders("cliente-pagamento").orders[0]?.paymentStatus, "pago");
    assert.equal(orders.getCustomerOrder("c1", "pedido-online"), null);
    assert.doesNotMatch(JSON.stringify(detail), /token-publico-para-o-pagamento|mp-interno/);
  });

  it("perfil: sem hash de senha, com o aceite mais recente", () => {
    const now = Date.now();
    db.getDb().prepare("INSERT INTO customer_consents (customer_id, kind, version, accepted_at) VALUES ('c1','terms','v1',?)").run(now - 1000);
    db.getDb().prepare("INSERT INTO customer_consents (customer_id, kind, version, accepted_at) VALUES ('c1','terms','v2',?)").run(now);
    db.getDb().prepare("INSERT INTO customer_consents (customer_id, kind, version, accepted_at) VALUES ('c1','privacy','p1',?)").run(now);
    const profile = auth.customerProfile("c1");
    assert.ok(profile);
    assert.equal(profile.email, "c1@exemplo.test");
    assert.ok(!JSON.stringify(profile).includes("password"));
    assert.equal(profile.consents.find((c) => c.kind === "terms")?.version, "v2");
    assert.equal(profile.consents.length, 2);
    assert.equal(auth.customerProfile("nao-existe"), null);
  });
});
