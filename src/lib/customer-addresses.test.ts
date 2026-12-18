import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { before, beforeEach, describe, it } from "node:test";

// Banco temporário e dados fictícios.
process.env.DATA_DIR = mkdtempSync(path.join(tmpdir(), "nv-enderecos-test-"));

const db = await import("./db.ts");
const addr = await import("./customer-addresses.ts");

const valid = (extra: Record<string, unknown> = {}) =>
  addr.addressSchema.parse({
    recipient: "Maria Teste",
    zip: "30.140-071",
    street: "Rua Exemplo",
    number: "100",
    city: "Cidade Exemplo",
    state: "mg",
    ...extra,
  });

function customer(id: string) {
  db.getDb()
    .prepare("INSERT INTO customers (id, email, name, password_hash, created_at, updated_at) VALUES (?, ?, 'Teste', 'x', 1, 1)")
    .run(id, `${id}@exemplo.test`);
}

describe("endereços do cliente", () => {
  before(() => {
    customer("c1");
    customer("c2");
  });
  beforeEach(() => {
    db.getDb().prepare("DELETE FROM customer_addresses").run();
  });

  it("normaliza CEP, UF e telefone e recusa dados ruins", () => {
    const ok = valid({ phone: "(31) 99999-0000" });
    assert.equal(ok.zip, "30140071");
    assert.equal(ok.state, "MG");
    assert.equal(ok.phone, "31999990000");
    assert.equal(addr.addressSchema.safeParse({ ...ok, zip: "123" }).success, false);
    assert.equal(addr.addressSchema.safeParse({ ...ok, state: "XX" }).success, false);
    assert.equal(addr.addressSchema.safeParse({ ...ok, phone: "12" }).success, false);
    assert.equal(addr.addressSchema.safeParse({ ...ok, street: "" }).success, false);
    assert.equal(addr.addressSchema.safeParse({ ...ok, city: "x".repeat(81) }).success, false);
  });

  it("recusa < > e marcas de direção do texto nos campos livres", () => {
    for (const field of ["recipient", "label", "street", "number", "complement", "district", "city"]) {
      for (const bad of ["Rua <b>X</b>", "abc\u202Edef", "abc\u0000def"]) {
        assert.throws(() => valid({ [field]: bad }), field + " " + JSON.stringify(bad));
      }
    }
    assert.doesNotThrow(() => valid({ street: "Rua São João, nº 5 - fundos" }));
  });

  it("o primeiro endereço vira padrão e pedir padrão troca o anterior", () => {
    const a = addr.createAddress("c1", valid());
    assert.ok(a.ok && a.address.isDefault);
    const b = addr.createAddress("c1", valid({ street: "Rua B" }));
    assert.ok(b.ok && !b.address.isDefault);
    const c = addr.createAddress("c1", valid({ street: "Rua C", isDefault: true }));
    assert.ok(c.ok && c.address.isDefault);
    const list = addr.listAddresses("c1");
    assert.equal(list.filter((x) => x.isDefault).length, 1);
    assert.equal(list[0].street, "Rua C");
  });

  it("limite por cliente, sem afetar outro cliente", () => {
    for (let i = 0; i < addr.MAX_ADDRESSES; i += 1) assert.ok(addr.createAddress("c1", valid({ street: `Rua ${i}` })).ok);
    const over = addr.createAddress("c1", valid());
    assert.deepEqual(over, { ok: false, reason: "limit" });
    assert.ok(addr.createAddress("c2", valid()).ok);
  });

  it("editar muda os campos e não tira o padrão com isDefault=false", () => {
    const a = addr.createAddress("c1", valid());
    assert.ok(a.ok);
    const edited = addr.updateAddress("c1", a.address.id, valid({ street: "Rua Nova", isDefault: false }));
    assert.equal(edited?.street, "Rua Nova");
    assert.equal(edited?.isDefault, true);
  });

  it("marcar como padrão mantém um só padrão", () => {
    const a = addr.createAddress("c1", valid());
    const b = addr.createAddress("c1", valid({ street: "Rua B" }));
    assert.ok(a.ok && b.ok);
    const set = addr.setDefaultAddress("c1", b.address.id);
    assert.equal(set?.isDefault, true);
    const defaults = addr.listAddresses("c1").filter((x) => x.isDefault);
    assert.deepEqual(defaults.map((x) => x.id), [b.address.id]);
  });

  it("excluir o padrão promove o mais recente; excluir o último deixa sem endereços", () => {
    const a = addr.createAddress("c1", valid({ street: "Rua A" }), 1000);
    const b = addr.createAddress("c1", valid({ street: "Rua B" }), 2000);
    const c = addr.createAddress("c1", valid({ street: "Rua C" }), 3000);
    assert.ok(a.ok && b.ok && c.ok);
    assert.equal(addr.deleteAddress("c1", a.address.id), true);
    assert.equal(addr.listAddresses("c1").find((x) => x.isDefault)?.id, c.address.id);
    assert.equal(addr.deleteAddress("c1", c.address.id), true);
    assert.equal(addr.listAddresses("c1").find((x) => x.isDefault)?.id, b.address.id);
    assert.equal(addr.deleteAddress("c1", b.address.id), true);
    assert.deepEqual(addr.listAddresses("c1"), []);
    const again = addr.createAddress("c1", valid());
    assert.ok(again.ok && again.address.isDefault);
  });

  it("excluir um endereço que não é o padrão não muda o padrão", () => {
    const a = addr.createAddress("c1", valid());
    const b = addr.createAddress("c1", valid({ street: "Rua B" }));
    assert.ok(a.ok && b.ok);
    addr.deleteAddress("c1", b.address.id);
    assert.equal(addr.listAddresses("c1")[0].id, a.address.id);
    assert.equal(addr.listAddresses("c1")[0].isDefault, true);
  });

  it("endereço de outro cliente é tratado como inexistente (ler, editar, padrão, excluir)", () => {
    const mine = addr.createAddress("c1", valid());
    assert.ok(mine.ok);
    const id = mine.address.id;
    assert.equal(addr.getAddress("c2", id), null);
    assert.equal(addr.updateAddress("c2", id, valid({ street: "Invasor" })), null);
    assert.equal(addr.setDefaultAddress("c2", id), null);
    assert.equal(addr.deleteAddress("c2", id), false);
    assert.equal(addr.getAddress("c2", "nao-existe"), null);
    const still = addr.getAddress("c1", id);
    assert.equal(still?.street, "Rua Exemplo");
  });

  it("o banco recusa dois padrões para o mesmo cliente", () => {
    const a = addr.createAddress("c1", valid());
    const b = addr.createAddress("c1", valid({ street: "Rua B" }));
    assert.ok(a.ok && b.ok);
    assert.throws(() => db.getDb().prepare("UPDATE customer_addresses SET is_default = 1 WHERE id = ?").run(b.address.id));
  });

  it("monta o texto do endereço para o pedido", () => {
    const a = addr.createAddress("c1", valid({ complement: "Apto 2", district: "Centro" }));
    assert.ok(a.ok);
    assert.equal(addr.addressLine(a.address), "Rua Exemplo, 100 - Apto 2 - Centro (CEP 30140-071)");
    assert.equal(addr.addressCity(a.address), "Cidade Exemplo/MG");
  });
});
