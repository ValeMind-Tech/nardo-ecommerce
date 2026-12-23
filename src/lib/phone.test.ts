import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { normalizePhone } from "./phone.ts";

describe("telefone do pedido", () => {
  it("variações do mesmo número viram a mesma chave", () => {
    const expected = "11900000002";
    for (const raw of ["(11) 90000-0002", "11900000002", "+55 (11) 90000-0002", "5511900000002", "0 11 90000-0002", "011 90000 0002"]) {
      assert.equal(normalizePhone(raw), expected, raw);
    }
  });

  it("aceita fixo com 10 dígitos", () => {
    assert.equal(normalizePhone("(12) 3000-0000"), "1230000000");
  });

  it("recusa sem dígitos suficientes ou com excesso", () => {
    for (const raw of ["", "sem-numero-aqui", "9999-9999", "123456789", "(11) 9000", "1".repeat(14)]) {
      assert.equal(normalizePhone(raw), null, raw);
    }
  });
});
