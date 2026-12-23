import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { clientIp, normalizeIp, trustedProxyHops, UNKNOWN_IP } from "./client-ip.ts";

const headers = (forwarded?: string) => ({ get: (name: string) => (name === "x-forwarded-for" ? (forwarded ?? null) : null) });

describe("IP do visitante", () => {
  it("usa o último salto escrito pelo proxy de confiança", () => {
    assert.equal(clientIp(headers("203.0.113.9"), 1), "203.0.113.9");
  });

  it("ignora o IP forjado no começo da lista", () => {
    assert.equal(clientIp(headers("1.2.3.4, 203.0.113.9"), 1), "203.0.113.9");
    assert.equal(clientIp(headers("1.2.3.4, 5.6.7.8, 203.0.113.9"), 1), "203.0.113.9");
  });

  it("respeita a quantidade de saltos configurada", () => {
    assert.equal(clientIp(headers("1.2.3.4, 203.0.113.9, 10.0.0.2"), 2), "203.0.113.9");
    assert.equal(clientIp(headers("203.0.113.9"), 2), UNKNOWN_IP);
  });

  it("não confia em cabeçalho nenhum com zero saltos ou sem cabeçalho", () => {
    assert.equal(clientIp(headers("203.0.113.9"), 0), UNKNOWN_IP);
    assert.equal(clientIp(headers(), 1), UNKNOWN_IP);
  });

  it("recusa formato inválido", () => {
    assert.equal(clientIp(headers("not-an-ip"), 1), UNKNOWN_IP);
    assert.equal(clientIp(headers("1.2.3.4, 999.1.1.1"), 1), UNKNOWN_IP);
    assert.equal(clientIp(headers("1.2.3.4; DROP TABLE"), 1), UNKNOWN_IP);
    assert.equal(clientIp(headers(""), 1), UNKNOWN_IP);
  });

  it("agrupa IPv6 pelo prefixo /64 e converte IPv4 mapeado", () => {
    assert.equal(normalizeIp("2001:db8:1:2:aaaa:bbbb:cccc:dddd"), normalizeIp("2001:db8:1:2::1"));
    assert.notEqual(normalizeIp("2001:db8:1:3::1"), normalizeIp("2001:db8:1:2::1"));
    assert.equal(normalizeIp("::ffff:203.0.113.9"), "203.0.113.9");
  });

  it("lê TRUSTED_PROXY_HOPS com padrão seguro", () => {
    assert.equal(trustedProxyHops(undefined), 1);
    assert.equal(trustedProxyHops(""), 1);
    assert.equal(trustedProxyHops("0"), 0);
    assert.equal(trustedProxyHops("2"), 2);
    assert.equal(trustedProxyHops("abc"), 1);
    assert.equal(trustedProxyHops("-1"), 1);
    assert.equal(trustedProxyHops("99"), 1);
  });
});
