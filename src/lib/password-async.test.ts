import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { hashPasswordAsync, needsRehash, verifyPasswordAsync } from "./password-async.ts";

describe("senha dos clientes (scrypt assíncrono)", () => {
  it("aceita a senha certa e recusa a errada", async () => {
    const hash = await hashPasswordAsync("senha-ficticia-123");
    assert.match(hash, /^scrypt-v2\$16384\$16\$1\$[0-9a-f]{32}\$[0-9a-f]{128}$/);
    assert.equal(await verifyPasswordAsync("senha-ficticia-123", hash), true);
    assert.equal(await verifyPasswordAsync("senha-ficticia-124", hash), false);
  });

  it("cada hash tem sal próprio", async () => {
    assert.notEqual(await hashPasswordAsync("igual-igual-1"), await hashPasswordAsync("igual-igual-1"));
  });

  it("formas equivalentes do mesmo texto (NFKC) valem igual", async () => {
    const hash = await hashPasswordAsync("ação-de-teste-1");
    assert.equal(await verifyPasswordAsync("a\u00e7\u00e3o-de-teste-1".normalize("NFD"), hash), true);
  });

  it("hash adulterado ou com parâmetros absurdos é recusado sem gastar memória", async () => {
    assert.equal(await verifyPasswordAsync("x", "lixo"), false);
    assert.equal(await verifyPasswordAsync("x", "scrypt-v2$999999999$16$1$aa$bb"), false);
    assert.equal(await verifyPasswordAsync("x", "scrypt$aa$bb"), false);
  });

  it("detecta hash com custo antigo para regravar no próximo login", async () => {
    assert.equal(needsRehash(await hashPasswordAsync("qualquer-coisa-1")), false);
    assert.equal(needsRehash("scrypt-v2$4096$8$1$" + "aa".repeat(16) + "$" + "bb".repeat(64)), true);
    assert.equal(needsRehash("scrypt$aa$bb"), true);
  });
});
