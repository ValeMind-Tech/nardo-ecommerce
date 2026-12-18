#!/usr/bin/env node
/**
 * Semente de TESTE LOCAL: cria um cliente e um administrador fictícios num banco temporário.
 * Não tem credenciais no código: e-mails e senhas vêm de variáveis de ambiente.
 *
 *   DATA_DIR=<pasta temporária>            (obrigatório)
 *   SEED_CUSTOMER_EMAIL / SEED_CUSTOMER_PASSWORD
 *   SEED_ADMIN_EMAIL    / SEED_ADMIN_PASSWORD
 *   node scripts/dev-seed.mjs [--reset]
 *
 * --reset apaga só o banco (store.db) da pasta temporária informada, antes de semear.
 * Recusa rodar em produção, em /opt/nardo-ecommerce e na pasta data/ do repositório.
 * É idempotente: rodar de novo não duplica nada.
 */
import { randomUUID } from "node:crypto";
import { existsSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const reset = process.argv.includes("--reset");

function fail(message) {
  console.error(`dev-seed: ${message}`);
  process.exit(1);
}

function inside(child, parent) {
  const rel = path.relative(parent, child);
  return rel === "" || (!rel.startsWith("..") && !path.isAbsolute(rel));
}

/* ---------- Trava de segurança (antes de abrir qualquer banco) ---------- */

if (process.env.NODE_ENV === "production") fail("recusado: NODE_ENV=production.");
if (process.env.DB_PATH) fail("recusado: DB_PATH definido. Use só DATA_DIR com uma pasta temporária.");
const rawDir = process.env.DATA_DIR?.trim();
if (!rawDir) fail("defina DATA_DIR com uma pasta temporária.");
const dataDir = path.resolve(rawDir);
const forbidden = [path.resolve(root, "data"), "/opt/nardo-ecommerce", path.resolve("/opt/nardo-ecommerce")];
if (forbidden.some((dir) => inside(dataDir, dir)) || /[\\/]opt[\\/]nardo-ecommerce/i.test(dataDir.replaceAll("\\", "/"))) {
  fail(`recusado: ${dataDir} é uma pasta de dados reais.`);
}
if (reset && !inside(dataDir, path.resolve(tmpdir()))) fail("--reset só vale para uma pasta dentro da pasta temporária do sistema.");

const customerEmail = process.env.SEED_CUSTOMER_EMAIL?.trim().toLowerCase();
const customerPassword = process.env.SEED_CUSTOMER_PASSWORD;
const adminEmail = process.env.SEED_ADMIN_EMAIL?.trim().toLowerCase();
const adminPassword = process.env.SEED_ADMIN_PASSWORD;
if (!customerEmail || !customerPassword || !adminEmail || !adminPassword) {
  fail("defina SEED_CUSTOMER_EMAIL, SEED_CUSTOMER_PASSWORD, SEED_ADMIN_EMAIL e SEED_ADMIN_PASSWORD.");
}

if (reset) {
  try {
    for (const suffix of ["", "-wal", "-shm"]) {
      const file = path.join(dataDir, `store.db${suffix}`);
      if (existsSync(file)) rmSync(file, { force: true });
    }
  } catch {
    fail("não foi possível apagar o banco temporário. Feche o site de teste e tente de novo.");
  }
  console.log("dev-seed: banco temporário apagado.");
}

/* ---------- Usa o código real do site (migração, hash, endereços) ---------- */

const lib = (name) => import(pathToFileURL(path.join(root, "src", "lib", name)).href);
const db = await lib("db.ts");
const { hashPassword } = await lib("password.ts");
const { hashPasswordAsync } = await lib("password-async.ts");
const addresses = await lib("customer-addresses.ts");
const customerAuth = await lib("customer-auth.ts");

const conn = db.getDb(); // cria o banco e aplica as migrações
const now = Date.now();

// Administrador: o e-mail é o nome de usuário.
const existingAdmin = db.findAdminUser(adminEmail);
if (existingAdmin) {
  db.updateAdminUserPassword(existingAdmin.id, hashPassword(adminPassword));
  console.log("dev-seed: admin já existia (senha de teste regravada).");
} else {
  db.insertAdminUser({
    id: `usr-${randomUUID()}`,
    username: adminEmail,
    name: "Admin Teste",
    passwordHash: hashPassword(adminPassword),
    createdAt: new Date().toISOString(),
  });
  console.log("dev-seed: admin criado.");
}

// Cliente: e-mail já confirmado, com aceite dos termos registrado.
const passwordHash = await hashPasswordAsync(customerPassword);
let customer = conn.prepare("SELECT id FROM customers WHERE email = ?").get(customerEmail);
if (customer) {
  conn.prepare("UPDATE customers SET password_hash = ?, email_verified_at = COALESCE(email_verified_at, ?), updated_at = ? WHERE id = ?").run(passwordHash, now, now, customer.id);
  console.log("dev-seed: cliente já existia (senha de teste regravada).");
} else {
  const id = randomUUID();
  conn
    .prepare("INSERT INTO customers (id, email, name, phone, password_hash, email_verified_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
    .run(id, customerEmail, "Cliente Teste", "31999990000", passwordHash, now, now, now);
  customer = { id };
  console.log("dev-seed: cliente criado.");
}
const customerId = customer.id;

const hasConsent = conn.prepare("SELECT COUNT(*) AS n FROM customer_consents WHERE customer_id = ?").get(customerId).n > 0;
if (!hasConsent) {
  const insert = conn.prepare("INSERT INTO customer_consents (customer_id, kind, version, accepted_at) VALUES (?, ?, ?, ?)");
  insert.run(customerId, "terms", customerAuth.TERMS_VERSION, now);
  insert.run(customerId, "privacy", customerAuth.PRIVACY_VERSION, now);
}

// Dois endereços fictícios (só se o cliente ainda não tem nenhum).
if (conn.prepare("SELECT COUNT(*) AS n FROM customer_addresses WHERE customer_id = ?").get(customerId).n === 0) {
  const base = { phone: "31999990000", zip: "30140-071", state: "MG", city: "Cidade Exemplo" };
  addresses.createAddress(
    customerId,
    addresses.addressSchema.parse({ ...base, label: "Casa", recipient: "Cliente Teste", street: "Rua das Flores", number: "100", complement: "Apto 2", district: "Centro", isDefault: true }),
  );
  addresses.createAddress(
    customerId,
    addresses.addressSchema.parse({ ...base, label: "Loja", recipient: "Cliente Teste", street: "Avenida Exemplo", number: "2500", district: "Bairro Teste" }),
  );
}

// Três pedidos fictícios em estados diferentes, ligados ao cliente.
const DAY = 24 * 60 * 60 * 1000;
const products = db.listProducts().slice(0, 3);
const fallback = [
  { id: "teste-produto-a", name: "Produto de teste A", price: 40, variants: ["Padrão"] },
  { id: "teste-produto-b", name: "Produto de teste B", price: 25, variants: ["Padrão"] },
];
const catalog = products.length >= 2 ? products : fallback;
const itemOf = (product, quantity) => {
  const variant = typeof product.variants?.[0] === "string" ? product.variants[0] : (product.variants?.[0]?.name ?? "Padrão");
  return { productId: product.id, name: product.name, variant, quantity, unitPrice: product.price, lineTotal: Math.round(product.price * quantity * 100) / 100 };
};
const plans = [
  { id: "teste-pedido-1", status: "novo", ageDays: 1, fulfillment: "delivery", payment: "Pix", items: [itemOf(catalog[0], 2), itemOf(catalog[1], 1)] },
  { id: "teste-pedido-2", status: "concluido", ageDays: 20, fulfillment: "retirada", payment: "Dinheiro", items: [itemOf(catalog[1], 3)] },
  { id: "teste-pedido-3", status: "cancelado", ageDays: 45, fulfillment: "delivery", payment: "Cartão", items: [itemOf(catalog[0], 1)] },
];
for (const plan of plans) {
  if (conn.prepare("SELECT 1 FROM orders WHERE id = ?").get(plan.id)) continue;
  const subtotal = Math.round(plan.items.reduce((sum, item) => sum + item.lineTotal, 0) * 100) / 100;
  db.insertOrder(
    {
      id: plan.id,
      createdAt: new Date(now - plan.ageDays * DAY).toISOString(),
      customerName: "Cliente Teste",
      customerPhone: "31999990000",
      city: "Cidade Exemplo/MG",
      address: plan.fulfillment === "delivery" ? "Rua das Flores, 100 - Apto 2 - Centro" : "",
      fulfillment: plan.fulfillment,
      payment: plan.payment,
      notes: "Pedido fictício de teste local.",
      discount: 0,
      subtotal,
      total: subtotal,
      status: plan.status,
      items: plan.items,
    },
    customerId,
  );
}

const counts = {
  enderecos: conn.prepare("SELECT COUNT(*) AS n FROM customer_addresses WHERE customer_id = ?").get(customerId).n,
  pedidos: conn.prepare("SELECT COUNT(*) AS n FROM orders WHERE customer_id = ?").get(customerId).n,
};
console.log(`dev-seed: pronto em ${dataDir} (cliente com ${counts.enderecos} endereços e ${counts.pedidos} pedidos).`);
conn.close();
