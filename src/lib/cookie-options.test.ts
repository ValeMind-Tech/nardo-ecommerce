import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { cookieName, cookieOptions, CUSTOMER_COOKIE, customerCookieOptions, DEVICE_COOKIE, expiredCookieOptions, SESSION_COOKIE } from "./cookie-options.ts";

describe("cookies do painel", () => {
  it("usa __Host- só quando o cookie é seguro", () => {
    assert.equal(cookieName(SESSION_COOKIE, true), "__Host-nv_admin_session");
    assert.equal(cookieName(SESSION_COOKIE, false), "nv_admin_session");
    assert.equal(cookieName(DEVICE_COOKIE, true), "__Host-nv_device");
  });

  it("o cookie seguro tem Secure, HttpOnly, Path=/ e nada de Domain", () => {
    const options = cookieOptions(true, 100) as Record<string, unknown>;
    assert.equal(options.secure, true);
    assert.equal(options.httpOnly, true);
    assert.equal(options.path, "/");
    assert.equal("domain" in options, false);
  });

  it("apagar o cookie __Host- repete Secure e Path=/ (senão o navegador ignora)", () => {
    const options = expiredCookieOptions(true) as Record<string, unknown>;
    assert.equal(options.secure, true);
    assert.equal(options.path, "/");
    assert.equal(options.httpOnly, true);
    assert.equal(options.maxAge, 0);
    assert.equal((options.expires as Date).getTime(), 0);
    assert.equal("domain" in options, false);
  });

  it("sem HTTPS o cookie apagado continua sem Secure", () => {
    assert.equal(expiredCookieOptions(false).secure, false);
  });
});

describe("cookie do cliente", () => {
  it("tem nome próprio, diferente do painel, e prefixo __Host- só quando seguro", () => {
    assert.notEqual(CUSTOMER_COOKIE, SESSION_COOKIE);
    assert.notEqual(CUSTOMER_COOKIE, DEVICE_COOKIE);
    assert.equal(cookieName(CUSTOMER_COOKIE, true), "__Host-nv_customer");
    assert.equal(cookieName(CUSTOMER_COOKIE, false), "nv_customer");
  });

  it("padrão é cookie de sessão (sem maxAge); 'manter conectado' tem maxAge; sempre HttpOnly, Lax e Path=/", () => {
    const short = customerCookieOptions(true);
    assert.equal("maxAge" in short, false);
    const long = customerCookieOptions(true, 2592000);
    assert.equal((long as { maxAge?: number }).maxAge, 2592000);
    for (const options of [short, long]) {
      assert.equal(options.httpOnly, true);
      assert.equal(options.sameSite, "lax");
      assert.equal(options.secure, true);
      assert.equal(options.path, "/");
      assert.equal("domain" in options, false);
    }
  });
});
