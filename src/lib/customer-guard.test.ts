import assert from "node:assert/strict";
import { describe, it } from "node:test";

process.env.SITE_URL = "https://loja.exemplo.test";
const { checkMutation, customerAreaEnabled, readJsonBody } = await import("./customer-guard.ts");

const headers = (values: Record<string, string>) => ({ get: (name: string) => values[name.toLowerCase()] ?? null });
const on = { CUSTOMER_AREA_ENABLED: "1" };
const good = { origin: "https://loja.exemplo.test", "content-type": "application/json" };

describe("proteção das rotas do cliente", () => {
  it("desligada por padrão: tudo devolve 404", () => {
    assert.equal(customerAreaEnabled({}), false);
    assert.equal(checkMutation(headers(good), {})?.status, 404);
    assert.equal(checkMutation(headers(good), { CUSTOMER_AREA_ENABLED: "true" })?.status, 404);
  });

  it("aceita só a origem do próprio site e JSON", () => {
    assert.equal(checkMutation(headers(good), on), null);
    assert.equal(checkMutation(headers({ ...good, "content-type": "application/json; charset=utf-8" }), on), null);
    assert.equal(checkMutation(headers({ ...good, origin: "https://outro-site.test" }), on)?.status, 403);
    assert.equal(checkMutation(headers({ "content-type": "application/json" }), on)?.status, 403);
    assert.equal(checkMutation(headers({ ...good, origin: "https://loja.exemplo.test.invasor.test" }), on)?.status, 403);
    assert.equal(checkMutation(headers({ ...good, origin: "null" }), on)?.status, 403);
    assert.equal(checkMutation(headers({ ...good, "content-type": "application/x-www-form-urlencoded" }), on)?.status, 415);
    assert.equal(checkMutation(headers({ origin: good.origin, "content-type": "text/plain" }), on)?.status, 415);
  });

  it("corpo grande demais ou inválido é recusado", async () => {
    const make = (text: string, length?: string) => ({ text: async () => text, headers: headers(length ? { "content-length": length } : {}) });
    assert.deepEqual(await readJsonBody(make('{"a":1}')), { a: 1 });
    assert.equal(await readJsonBody(make("{nao-json")), undefined);
    assert.equal(await readJsonBody(make("{}", "999999")), undefined);
    assert.equal(await readJsonBody(make(`{"a":"${"x".repeat(20000)}"}`)), undefined);
  });
});
