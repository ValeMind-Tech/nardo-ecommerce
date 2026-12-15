import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { hashPassword, verifyPassword } from "./password.ts";

describe("senhas do painel", () => {
  it("verifica a senha certa e recusa a errada", () => {
    const stored = hashPassword("uma-senha-forte-123");
    assert.equal(verifyPassword("uma-senha-forte-123", stored), true);
    assert.equal(verifyPassword("uma-senha-forte-124", stored), false);
    assert.equal(verifyPassword("", stored), false);
  });

  it("usa sal diferente a cada hash", () => {
    const first = hashPassword("mesma-senha");
    const second = hashPassword("mesma-senha");
    assert.notEqual(first, second);
    assert.equal(verifyPassword("mesma-senha", first), true);
    assert.equal(verifyPassword("mesma-senha", second), true);
  });

  it("recusa hashes inválidos sem quebrar", () => {
    assert.equal(verifyPassword("senha", ""), false);
    assert.equal(verifyPassword("senha", "scrypt$abc"), false);
    assert.equal(verifyPassword("senha", "outro$abc$def"), false);
    assert.equal(verifyPassword("senha", "scrypt$abc$"), false);
  });
});
