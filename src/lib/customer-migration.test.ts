import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, describe, it } from "node:test";
import Database from "better-sqlite3";

// Bancos temporários e dados fictícios: nada toca o banco real.
const dir = mkdtempSync(path.join(tmpdir(), "nv-migracao-"));
const dbModule = await import("./db.ts");
const { insertOrder } = dbModule;

const globalForDb = globalThis as unknown as { __nvDb?: Database.Database };

function openWith(file: string) {
  globalForDb.__nvDb?.close();
  globalForDb.__nvDb = undefined;
  process.env.DB_PATH = file;
  return dbModule.getDb();
}

after(() => {
  globalForDb.__nvDb?.close();
  delete process.env.DB_PATH;
  rmSync(dir, { recursive: true, force: true });
});

const NEW_TABLES = ["customers", "customer_sessions", "customer_tokens", "customer_signup_codes", "customer_addresses", "customer_consents"];

function tableNames(db: Database.Database) {
  return (db.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all() as Array<{ name: string }>).map((row) => row.name);
}

function schemaSnapshot(db: Database.Database) {
  return db.prepare("SELECT type, name, sql FROM sqlite_master ORDER BY name").all();
}

const guestOrder = {
  id: "ped-teste-1",
  createdAt: "2026-12-01T10:00:00.000Z",
  customerName: "Cliente Fictício",
  customerPhone: "31900000000",
  city: "Cidade Teste",
  address: "",
  fulfillment: "retirada" as const,
  payment: "pix",
  notes: "",
  couponCode: undefined,
  discount: 0,
  subtotal: 100,
  total: 100,
  status: "novo" as const,
  items: [],
};

describe("migração da área do cliente", () => {
  it("banco ANTIGO: acrescenta as tabelas e mantém os dados e o esquema anterior", () => {
    const file = path.join(dir, "antigo.db");
    const legacy = new Database(file);
    legacy.exec(readFileSync(new URL("./fixtures/schema-antigo.sql", import.meta.url), "utf8"));
    legacy.exec(
      `INSERT INTO admin_users (id, username, name, password_hash, created_at) VALUES ('usr-x', 'admin-teste', 'Teste', 'hash-ficticio', '2026-01-01');
       INSERT INTO orders (id, created_at, customer_name, customer_phone, fulfillment, payment, subtotal, total)
         VALUES ('ped-antigo', '2026-01-02T00:00:00Z', 'Fulano Teste', '31911112222', 'retirada', 'pix', 50, 50);`,
    );
    const oldSchema = legacy.prepare("SELECT name, sql FROM sqlite_master WHERE sql IS NOT NULL").all() as Array<{ name: string; sql: string }>;
    legacy.close();

    const db = openWith(file);
    const names = tableNames(db);
    for (const table of NEW_TABLES) assert.ok(names.includes(table), `falta ${table}`);

    // Dados antigos intactos e o pedido antigo é de convidado.
    assert.equal((db.prepare("SELECT COUNT(*) AS c FROM admin_users").get() as { c: number }).c, 1);
    const order = db.prepare("SELECT customer_name, customer_id FROM orders WHERE id = 'ped-antigo'").get() as {
      customer_name: string;
      customer_id: string | null;
    };
    assert.deepEqual(order, { customer_name: "Fulano Teste", customer_id: null });

    // Nenhuma tabela/índice antigo mudou, exceto orders (ganhou a coluna).
    const now = new Map((db.prepare("SELECT name, sql FROM sqlite_master WHERE sql IS NOT NULL").all() as Array<{ name: string; sql: string }>).map((r) => [r.name, r.sql]));
    for (const before of oldSchema) {
      if (before.name === "orders") continue;
      assert.equal(now.get(before.name), before.sql, `${before.name} foi alterada`);
    }
    assert.deepEqual(db.pragma("foreign_key_check"), []);
    assert.equal(db.pragma("integrity_check", { simple: true }), "ok");
  });

  it("preserva pedidos pagos de um banco da main sem atribuí-los a um cliente", () => {
    const file = path.join(dir, "main.db");
    const existing = new Database(file);
    existing.exec(readFileSync(new URL("./fixtures/schema-antigo.sql", import.meta.url), "utf8"));
    existing.exec(`
      ALTER TABLE orders ADD COLUMN payment_flow TEXT;
      ALTER TABLE orders ADD COLUMN payment_status TEXT;
      ALTER TABLE orders ADD COLUMN public_token TEXT;
      INSERT INTO orders (id, created_at, customer_name, customer_phone, fulfillment, payment, subtotal, total, payment_flow, payment_status, public_token)
      VALUES ('ped-pago', '2026-01-02T00:00:00Z', 'Teste', '11999990000', 'retirada', 'Pix', 100, 100, 'pix', 'pago', 'token-preservado');
    `);
    existing.close();

    const db = openWith(file);
    assert.deepEqual(db.prepare("SELECT customer_id, payment_flow, payment_status, public_token FROM orders WHERE id = 'ped-pago'").get(), {
      customer_id: null, payment_flow: "pix", payment_status: "pago", public_token: "token-preservado",
    });
    assert.deepEqual(db.pragma("foreign_key_check"), []);
  });

  it("banco NOVO: cria tudo, e rodar de novo (idempotente) não muda nada", () => {
    const file = path.join(dir, "novo.db");
    const first = openWith(file);
    const snapshot = schemaSnapshot(first);
    for (const table of NEW_TABLES) assert.ok(tableNames(first).includes(table));
    const columns = (first.prepare("PRAGMA table_info(orders)").all() as Array<{ name: string }>).map((c) => c.name);
    assert.ok(columns.includes("customer_id"));

    const second = openWith(file);
    assert.deepEqual(schemaSnapshot(second), snapshot);
    const third = openWith(file);
    assert.deepEqual(schemaSnapshot(third), snapshot);
  });

  it("pedido de convidado segue funcionando (customer_id nulo)", () => {
    const db = openWith(path.join(dir, "convidado.db"));
    insertOrder(guestOrder);
    const row = db.prepare("SELECT customer_id FROM orders WHERE id = ?").get(guestOrder.id) as { customer_id: string | null };
    assert.equal(row.customer_id, null);
  });

  it("restrições: um endereço padrão por cliente; excluir cliente solta o pedido e apaga o resto", () => {
    const db = openWith(path.join(dir, "regras.db"));
    const now = Date.now();
    db.prepare("INSERT INTO customers (id, email, name, password_hash, created_at, updated_at) VALUES ('c1', 'a@teste.test', 'A', 'x', ?, ?)").run(now, now);
    const addAddress = db.prepare(
      "INSERT INTO customer_addresses (id, customer_id, recipient, street, city, is_default, created_at, updated_at) VALUES (?, 'c1', 'A', 'Rua Teste', 'Cidade', ?, ?, ?)",
    );
    addAddress.run("e1", 1, now, now);
    addAddress.run("e2", 0, now, now);
    assert.throws(() => addAddress.run("e3", 1, now, now), /UNIQUE/);

    // E-mail é único sem diferenciar maiúsculas.
    assert.throws(
      () => db.prepare("INSERT INTO customers (id, email, name, password_hash, created_at, updated_at) VALUES ('c2', 'A@TESTE.test', 'B', 'x', ?, ?)").run(now, now),
      /UNIQUE/,
    );

    insertOrder({ ...guestOrder, id: "ped-vinculado" });
    db.prepare("UPDATE orders SET customer_id = 'c1' WHERE id = 'ped-vinculado'").run();
    db.prepare("INSERT INTO customer_consents (customer_id, kind, version, accepted_at) VALUES ('c1', 'terms', 'v-teste', ?)").run(now);
    db.prepare("DELETE FROM customers WHERE id = 'c1'").run();
    assert.equal((db.prepare("SELECT COUNT(*) AS c FROM customer_addresses").get() as { c: number }).c, 0);
    assert.equal((db.prepare("SELECT COUNT(*) AS c FROM customer_consents").get() as { c: number }).c, 0);
    assert.deepEqual(db.prepare("SELECT customer_id FROM orders WHERE id = 'ped-vinculado'").get(), { customer_id: null });
  });
});
