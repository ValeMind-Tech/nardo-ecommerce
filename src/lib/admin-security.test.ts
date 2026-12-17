import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, before, describe, it } from "node:test";
import { createHash } from "node:crypto";

// Banco temporário e dados fictícios: nada toca o banco real.
const dir = mkdtempSync(path.join(tmpdir(), "nv-auth-test-"));
process.env.DATA_DIR = dir;

const security = await import("./admin-security.ts");
const db = await import("./db.ts");
const { hashPassword } = await import("./password.ts");

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const SECOND = 1000;
const T0 = 1_800_000_000_000;

function addUser(id: string, username: string, password: string) {
  db.insertAdminUser({ id, username, name: "Teste", passwordHash: hashPassword(password), createdAt: new Date(T0).toISOString() });
}

before(() => {
  addUser("usr-1", "teste", "senha-ficticia-123");
  addUser("usr-2", "outro", "outra-senha-456");
});

after(() => {
  db.getDb().close();
  rmSync(dir, { recursive: true, force: true });
});

const blocked = (result: { ok: boolean; blocked?: boolean }) => result.ok === false && result.blocked === true;

describe("limite de tentativas de login (atraso crescente)", () => {
  it("falhas livres não atrasam; depois delas a espera cresce até um teto", () => {
    const p = security.PAIR_POLICY;
    assert.equal(security.backoffDelayMs(p.free, p), 0);
    const first = security.backoffDelayMs(p.free + 1, p);
    const second = security.backoffDelayMs(p.free + 2, p);
    assert.ok(first > 0 && second === first * 2);
    assert.equal(security.backoffDelayMs(500, p), p.capMs);
    assert.equal(security.backoffDelayMs(500, security.USER_POLICY), security.USER_POLICY.capMs);
  });

  it("depois de várias falhas recusa até com a senha certa, e libera quando a espera passa", () => {
    const ip = "198.51.100.1";
    for (let i = 0; i < security.PAIR_POLICY.free; i++) {
      const result = security.authenticate("teste", "errada", ip, T0 + i);
      assert.equal(blocked(result), false);
    }
    // A falha seguinte ainda é conferida, e só então começa a espera.
    assert.equal(blocked(security.authenticate("teste", "errada", ip, T0 + 10)), false);
    assert.equal(blocked(security.authenticate("teste", "senha-ficticia-123", ip, T0 + 11)), true);
    assert.equal(security.authenticate("teste", "senha-ficticia-123", ip, T0 + 11 * SECOND).ok, true);
  });

  it("a espera nunca passa do teto: o administrador não fica trancado", () => {
    const ip = "198.51.100.2";
    let now = T0;
    for (let i = 0; i < 40; i++) {
      const wait = security.blockedSeconds([`login:pair:outro|${ip}`, "login:user:outro"], now);
      now += wait * 1000 + 1;
      security.authenticate("outro", "errada", ip, now);
    }
    const cap = Math.max(security.PAIR_POLICY.capMs, security.USER_POLICY.capMs, security.IP_POLICY.capMs);
    const wait = security.blockedSeconds([`login:pair:outro|${ip}`, "login:user:outro", `login:ip:${ip}`], now);
    assert.ok(wait * 1000 <= cap, `${wait}s passa do teto`);
    // Esperando o teto, a senha certa entra.
    assert.equal(security.authenticate("outro", "outra-senha-456", ip, now + cap + 1000).ok, true);
  });

  it("tentativas feitas durante a espera não aumentam a espera", () => {
    const ip = "198.51.100.7";
    for (let i = 0; i < 6; i++) security.authenticate("alvo", "x", ip, T0 + i);
    const before = security.blockedSeconds([`login:pair:alvo|${ip}`], T0 + 10);
    for (let i = 0; i < 50; i++) security.authenticate("alvo", "x", ip, T0 + 20 + i);
    assert.equal(security.blockedSeconds([`login:pair:alvo|${ip}`], T0 + 10), before);
  });

  it("usuário inexistente recebe o mesmo tratamento e a mesma resposta", () => {
    const ip = "198.51.100.3";
    for (let i = 0; i < 8; i++) security.authenticate("fantasma", "x", ip, T0 + i);
    const ghost = security.authenticate("fantasma", "x", ip, T0 + 10);
    for (let i = 0; i < 8; i++) security.authenticate("teste", "x", "198.51.100.30", T0 + i);
    const real = security.authenticate("teste", "x", "198.51.100.30", T0 + 10);
    assert.deepEqual({ ok: ghost.ok, blocked: blocked(ghost) }, { ok: real.ok, blocked: blocked(real) });
    assert.equal(blocked(ghost), true);
  });

  it("ataque vindo de um IP não atrasa o administrador que entra de outro IP além do teto por usuário", () => {
    for (let i = 0; i < 60; i++) security.authenticate("admin2", "x", "198.51.100.4", T0 + i);
    const userWait = security.blockedSeconds(["login:user:admin2"], T0 + 100);
    assert.ok(userWait * 1000 <= security.USER_POLICY.capMs);
    // Passado o teto por usuário, o IP legítimo (outro par) entra.
    db.insertAdminUser({ id: "usr-3", username: "admin2", name: "Teste", passwordHash: hashPassword("senha-admin-2"), createdAt: "x" });
    const ok = security.authenticate("admin2", "senha-admin-2", "198.51.100.40", T0 + 100 + security.USER_POLICY.capMs + 1000);
    assert.equal(ok.ok, true);
  });

  it("o teto por IP é alto: poucas falhas de um mesmo IP não afetam outros usuários", () => {
    const ip = "198.51.100.8";
    for (let i = 0; i < 10; i++) security.authenticate(`nome${i}`, "x", ip, T0 + i);
    assert.equal(security.authenticate("outro", "outra-senha-456", ip, T0 + 100).ok, true);
  });

  it("IP em massa (centenas de falhas) entra em espera pelo teto do IP", () => {
    const ip = "198.51.100.9";
    for (let i = 0; i < 200; i++) security.authenticate(`massa${i}`, "x", ip, T0 + i * 10);
    assert.equal(blocked(security.authenticate("outro", "outra-senha-456", ip, T0 + 2000)), true);
    assert.equal(security.authenticate("outro", "outra-senha-456", ip, T0 + 2000 + security.IP_POLICY.capMs + 1).ok, true);
  });

  it("login certo zera a contagem do par e do usuário", () => {
    const ip = "198.51.100.6";
    for (let i = 0; i < 3; i++) security.authenticate("outro", "x", ip, T0 + i);
    assert.equal(security.authenticate("outro", "outra-senha-456", ip, T0 + 50).ok, true);
    const row = db.getDb().prepare("SELECT COUNT(*) AS n FROM rate_limits WHERE key IN (?, ?)").get(`login:pair:outro|${ip}`, "login:user:outro") as { n: number };
    assert.equal(row.n, 0);
  });

  it("a contagem fica gravada no banco (sobrevive a reinício)", () => {
    const row = db.getDb().prepare("SELECT blocked_until FROM rate_limits WHERE key = 'login:user:fantasma'").get() as {
      blocked_until: number;
    };
    assert.ok(row.blocked_until > T0);
  });
});

describe("limite por janela (pedidos)", () => {
  it("aceita até o máximo e recusa o excesso, depois libera", () => {
    const key = "orders:ip:teste";
    for (let i = 0; i < 3; i++) assert.equal(security.withinWindowLimit(key, 3, 10 * MINUTE, T0 + i), true);
    assert.equal(security.withinWindowLimit(key, 3, 10 * MINUTE, T0 + 5), false);
    assert.equal(security.withinWindowLimit(key, 3, 10 * MINUTE, T0 + 11 * MINUTE), true);
  });
});

describe("sessões no servidor", () => {
  it("guarda só o hash do token", () => {
    const token = security.createAdminSession("usr-1", T0);
    assert.match(token, /^[A-Za-z0-9_-]{43}$/);
    const rows = db.getDb().prepare("SELECT token_hash FROM admin_sessions").all() as Array<{ token_hash: string }>;
    assert.ok(rows.some((row) => row.token_hash === createHash("sha256").update(token).digest("hex")));
    assert.ok(rows.every((row) => row.token_hash !== token));
    assert.equal(security.validateAdminSession(token, T0 + 1000)?.id, "usr-1");
  });

  it("recusa token inventado, vazio ou do cookie antigo", () => {
    assert.equal(security.validateAdminSession(undefined, T0), null);
    assert.equal(security.validateAdminSession("", T0), null);
    assert.equal(security.validateAdminSession("usr-1.1900000000000.abcdef", T0), null);
    assert.equal(security.validateAdminSession("A".repeat(43), T0), null);
  });

  it("expira por inatividade de 24 h e se renova com o uso", () => {
    const token = security.createAdminSession("usr-1", T0);
    assert.ok(security.validateAdminSession(token, T0 + 20 * HOUR));
    assert.ok(security.validateAdminSession(token, T0 + 40 * HOUR), "uso recente mantém a sessão");
    assert.equal(security.validateAdminSession(token, T0 + 40 * HOUR + 25 * HOUR), null);
    assert.equal(security.validateAdminSession(token, T0 + 40 * HOUR + 1), null, "linha apagada depois de expirar");
  });

  it("expira em 7 dias mesmo com uso constante", () => {
    const token = security.createAdminSession("usr-1", T0);
    // Uso a cada 12 h durante 6 dias: a inatividade nunca vence.
    for (let step = 1; step <= 12; step++) assert.ok(security.validateAdminSession(token, T0 + step * 12 * HOUR));
    assert.ok(security.validateAdminSession(token, T0 + 7 * 24 * HOUR - 12 * HOUR));
    assert.equal(security.validateAdminSession(token, T0 + 7 * 24 * HOUR + 1), null);
  });

  it("logout apaga a sessão", () => {
    const token = security.createAdminSession("usr-1", T0);
    security.revokeAdminSession(token);
    assert.equal(security.validateAdminSession(token, T0 + 1), null);
    const count = db.getDb().prepare("SELECT COUNT(*) AS n FROM admin_sessions WHERE token_hash = ?").get(security.hashToken(token)) as { n: number };
    assert.equal(count.n, 0);
  });

  it("trocar a senha encerra as outras sessões e mantém a atual", () => {
    const current = security.createAdminSession("usr-1", T0);
    const other = security.createAdminSession("usr-1", T0);
    const someoneElse = security.createAdminSession("usr-2", T0);
    security.revokeOtherAdminSessions("usr-1", current);
    assert.ok(security.validateAdminSession(current, T0 + 1000));
    assert.equal(security.validateAdminSession(other, T0 + 1000), null);
    assert.ok(security.validateAdminSession(someoneElse, T0 + 1000), "sessão de outro usuário não é afetada");
  });

  it("a limpeza remove sessões vencidas", () => {
    security.createAdminSession("usr-2", T0 - 10 * 24 * HOUR);
    security.purgeExpiredSessions(T0);
    const old = db.getDb().prepare("SELECT COUNT(*) AS n FROM admin_sessions WHERE expires_at <= ?").get(T0) as { n: number };
    assert.equal(old.n, 0);
  });
});

describe("troca de senha", () => {
  it("atrasa tentativas erradas da senha atual e libera depois", () => {
    for (let i = 0; i < security.PASSWORD_CHANGE_POLICY.free + 1; i++) {
      assert.equal(security.checkCurrentPassword("usr-2", "errada", T0 + i), "wrong");
    }
    assert.equal(security.checkCurrentPassword("usr-2", "outra-senha-456", T0 + 100), "blocked");
    assert.equal(security.checkCurrentPassword("usr-2", "outra-senha-456", T0 + 10 * MINUTE), "ok");
  });
});

describe("cookie de dispositivo conhecido", () => {
  const secret = "segredo-ficticio-de-teste";

  before(() => {
    db.insertAdminUser({ id: "usr-9", username: "dono", name: "Teste", passwordHash: hashPassword("senha-dono-789"), createdAt: "x" });
  });

  it("assina, confere e rejeita adulteração, outro usuário, outro segredo e vencimento", () => {
    const token = security.issueDeviceToken("usr-9", secret, T0);
    assert.ok(security.verifyDeviceToken(token, "usr-9", secret, T0 + 1000));
    assert.equal(security.verifyDeviceToken(token, "usr-1", secret, T0 + 1000), null, "de outro usuário");
    assert.equal(security.verifyDeviceToken(token, "usr-9", "outro-segredo", T0 + 1000), null, "outro segredo");
    assert.equal(security.verifyDeviceToken(token, "usr-9", secret, T0 + security.DEVICE_MAX_AGE_MS + 1), null, "vencido");
    assert.equal(security.verifyDeviceToken(token.slice(0, -2) + "AA", "usr-9", secret, T0), null, "assinatura alterada");
    const [user, nonce, , sig] = token.split(".");
    assert.equal(security.verifyDeviceToken(`${user}.${nonce}.${T0 * 2}.${sig}`, "usr-9", secret, T0), null, "validade estendida");
    assert.equal(security.verifyDeviceToken(undefined, "usr-9", secret, T0), null);
    assert.equal(security.verifyDeviceToken(token, "usr-9", "", T0), null);
  });

  it("não carrega dado pessoal além do id opaco do usuário", () => {
    const token = security.issueDeviceToken("usr-9", secret, T0);
    assert.equal(token.includes("dono"), false);
  });

  it("robô sem cookie tranca o usuário para ele, mas o administrador com cookie ainda entra", () => {
    const device = { token: security.issueDeviceToken("usr-9", secret, T0), secret };
    // O robô troca de IP a cada tentativa, então só o limite por usuário o segura.
    for (let i = 0; i < 12; i++) security.authenticate("dono", "chute", `203.0.113.${100 + i}`, T0 + i);
    const wait = security.blockedSeconds(["login:user:dono"], T0 + 20);
    assert.ok(wait > 0, "o limite compartilhado está em espera");
    // Sem cookie: recusado, mesmo com a senha certa.
    assert.equal(blocked(security.authenticate("dono", "senha-dono-789", "203.0.113.51", T0 + 20)), true);
    // Com cookie válido: entra.
    assert.equal(security.authenticate("dono", "senha-dono-789", "203.0.113.51", T0 + 20, device).ok, true);
  });

  it("cookie forjado ou de outro usuário não vale", () => {
    for (let i = 0; i < 12; i++) security.authenticate("dono", "chute", `203.0.114.${i}`, T0 + 100 + i);
    const forged = { token: `usr-9.AAAA.${T0 + security.DEVICE_MAX_AGE_MS}.${"A".repeat(43)}`, secret };
    const otherUser = { token: security.issueDeviceToken("usr-1", secret, T0), secret };
    assert.equal(blocked(security.authenticate("dono", "senha-dono-789", "203.0.113.61", T0 + 120, forged)), true);
    assert.equal(blocked(security.authenticate("dono", "senha-dono-789", "203.0.113.61", T0 + 120, otherUser)), true);
  });

  it("o dispositivo tem cota própria: errar demais com cookie também atrasa", () => {
    const device = { token: security.issueDeviceToken("usr-9", secret, T0), secret };
    const t = T0 + 10 * HOUR;
    for (let i = 0; i < security.DEVICE_POLICY.free + 1; i++) security.authenticate("dono", "errada", "203.0.113.70", t + i, device);
    assert.equal(blocked(security.authenticate("dono", "senha-dono-789", "203.0.113.70", t + 100, device)), true);
    assert.equal(security.authenticate("dono", "senha-dono-789", "203.0.113.70", t + security.DEVICE_POLICY.capMs + 1000, device).ok, true);
  });

  it("falha com cookie não conta no limite compartilhado do usuário", () => {
    const device = { token: security.issueDeviceToken("usr-9", secret, T0), secret };
    const t = T0 + 30 * HOUR;
    security.authenticate("dono", "errada", "203.0.113.80", t, device);
    const row = db.getDb().prepare("SELECT COUNT(*) AS n FROM rate_limits WHERE key LIKE 'login:%' AND key LIKE '%dono%' AND updated_at = ?").get(t) as { n: number };
    assert.equal(row.n, 0);
  });
});

describe("limpeza da tabela de limites", () => {
  it("apaga limites antigos durante o uso normal, sem depender do login do admin", () => {
    db.getDb().prepare("INSERT INTO rate_limits (key, count, window_start, blocked_until, updated_at) VALUES ('orders:ip:velho', 1, ?, 0, ?)").run(T0 - 10 * HOUR, T0 - 10 * HOUR);
    for (let i = 0; i < 100; i++) security.withinWindowLimit(`orders:ip:novo${i}`, 5, 10 * MINUTE, T0 + 50 * HOUR);
    const old = db.getDb().prepare("SELECT COUNT(*) AS n FROM rate_limits WHERE key = 'orders:ip:velho'").get() as { n: number };
    assert.equal(old.n, 0);
  });
});
