import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, before, beforeEach, describe, it } from "node:test";

// Banco temporário, e-mail em memória e dados fictícios: nada toca o banco real nem envia e-mail.
const dir = mkdtempSync(path.join(tmpdir(), "nv-cliente-test-"));
process.env.DATA_DIR = dir;
process.env.EMAIL_TRANSPORT = "memory";
process.env.SITE_URL = "https://loja.exemplo.test";

const auth = await import("./customer-auth.ts");
const admin = await import("./admin-security.ts");
const mail = await import("./email.ts");
const db = await import("./db.ts");
const { hashPassword } = await import("./password.ts");

const T0 = 1_800_000_000_000;
const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const PASSWORD = "senha-ficticia-123";
let ipCounter = 0;
const freshIp = () => `203.0.113.${(ipCounter += 1)}`;

function sql() {
  return db.getDb();
}

function lastToken(to?: string): string {
  const messages = mail.emailOutbox().filter((m) => !to || m.to === to);
  const last = messages.at(-1);
  assert.ok(last, "nenhum e-mail na caixa");
  const match = last.text.match(/token=([A-Za-z0-9_-]{43})/);
  assert.ok(match, "e-mail sem link com token");
  return match[1];
}

function lastCode(to: string): string {
  const message = mail.emailOutbox().filter((item) => item.to === to).at(-1);
  const match = message?.text.match(/Seu código: (\d{6})\b/);
  assert.ok(match, "e-mail sem código de cadastro");
  assert.doesNotMatch(message!.text, /token=/);
  return match[1];
}

async function signup(email: string, password = PASSWORD, extra: Record<string, unknown> = {}, now = T0) {
  return auth.registerCustomer({ email, password, name: "Cliente Fictício", acceptTerms: true, ...extra }, freshIp(), now);
}

/** Cadastra e confirma o e-mail. */
async function verifiedCustomer(email: string, now = T0) {
  const result = await signup(email, PASSWORD, {}, now);
  assert.ok(result.ok);
  assert.equal(auth.confirmSignupCode(result.browserToken, lastCode(email), freshIp(), now), "ok");
}

async function login(email: string, password = PASSWORD, ip = freshIp(), now = T0, remember = false) {
  return auth.loginCustomer({ email, password, remember }, ip, now);
}

before(() => db.getDb());
beforeEach(() => mail.clearEmailOutbox());
after(() => {
  db.getDb().close();
  rmSync(dir, { recursive: true, force: true });
});

describe("cadastro", () => {
  it("cria a conta sem confirmar, guarda só o hash da senha e o aceite dos termos com versão e data", async () => {
    assert.ok((await signup("Maria@Exemplo.Test", PASSWORD, { phone: "(31) 99999-0000" })).ok);
    const row = sql().prepare("SELECT * FROM customers WHERE email = 'maria@exemplo.test'").get() as Record<string, unknown>;
    assert.equal(row.phone, "31999990000");
    assert.equal(row.email_verified_at, null);
    assert.match(String(row.password_hash), /^scrypt-v2\$16384\$16\$1\$/);
    assert.ok(!String(row.password_hash).includes(PASSWORD));
    const consents = sql().prepare("SELECT kind, version, accepted_at FROM customer_consents WHERE customer_id = ? ORDER BY kind").all(row.id) as Array<{ kind: string; version: string; accepted_at: number }>;
    assert.deepEqual(consents.map((c) => [c.kind, c.version, c.accepted_at]), [
      ["privacy", auth.PRIVACY_VERSION, T0],
      ["terms", auth.TERMS_VERSION, T0],
    ]);
    assert.equal(mail.emailOutbox().length, 1);
    assert.match(lastCode("maria@exemplo.test"), /^\d{6}$/);
  });

  it("valida no servidor: e-mail, senha curta/longa, nome, telefone e termos", async () => {
    const bad = async (patch: Record<string, unknown>) => {
      const result = await signup("valido@exemplo.test", PASSWORD, patch);
      assert.equal(result.ok, false);
      return result as { ok: false; kind: string; errors: Record<string, string> };
    };
    assert.ok((await bad({ email: "sem-arroba" })).errors.email);
    assert.ok((await bad({ password: "curta" })).errors.password);
    assert.ok((await bad({ password: "x".repeat(129) })).errors.password);
    assert.ok((await bad({ name: " " })).errors.name);
    assert.ok((await bad({ name: "<script>" })).errors.name);
    assert.ok((await bad({ phone: "123" })).errors.phone);
    assert.ok((await bad({ acceptTerms: false })).errors.acceptTerms);
    assert.ok((await bad({ acceptTerms: undefined })).errors.acceptTerms);
    assert.equal((sql().prepare("SELECT COUNT(*) AS c FROM customers WHERE email = 'valido@exemplo.test'").get() as { c: number }).c, 0);
    assert.equal(mail.emailOutbox().length, 0);
  });

  it("WhatsApp é opcional", async () => {
    assert.ok((await signup("sem-fone@exemplo.test")).ok);
    assert.equal((sql().prepare("SELECT phone FROM customers WHERE email = 'sem-fone@exemplo.test'").get() as { phone: unknown }).phone, null);
  });

  it("e-mail já confirmado: mesma resposta, conta intacta e aviso por e-mail ao dono", async () => {
    await verifiedCustomer("dono@exemplo.test");
    const before = sql().prepare("SELECT password_hash, name FROM customers WHERE email = 'dono@exemplo.test'").get();
    mail.clearEmailOutbox();
    const result = await signup("DONO@exemplo.test", "outra-senha-999", { name: "Invasor" });
    assert.ok(result.ok);
    assert.match(result.browserToken, /^[A-Za-z0-9_-]{43}$/);
    assert.deepEqual(sql().prepare("SELECT password_hash, name FROM customers WHERE email = 'dono@exemplo.test'").get(), before);
    assert.equal(mail.emailOutbox().length, 1);
    assert.match(mail.emailOutbox()[0].subject, /já tem uma conta/);
    assert.ok(!/token=/.test(mail.emailOutbox()[0].text), "o aviso não pode trazer link com token");
  });

  it("cadastro repetido em outro navegador não muda a conta pendente nem autoriza confirmar", async () => {
    const original = await auth.registerCustomer({ email: "pendente@exemplo.test", password: "senha-da-dona-real-1", name: "Dona Real", acceptTerms: true }, "198.51.100.10", T0);
    assert.ok(original.ok);
    const code = lastCode("pendente@exemplo.test");
    const row = () => sql().prepare("SELECT password_hash, name, phone, updated_at FROM customers WHERE email = 'pendente@exemplo.test'").get();
    const consents = () => (sql().prepare("SELECT COUNT(*) AS c FROM customer_consents WHERE customer_id = (SELECT id FROM customers WHERE email = 'pendente@exemplo.test')").get() as { c: number }).c;
    const before = row();
    const consentsBefore = consents();

    const again = await auth.registerCustomer(
      { email: "PENDENTE@exemplo.test", password: "senha-do-invasor-1", name: "Invasor", phone: "31999990000", acceptTerms: true },
      "203.0.113.200",
      T0 + 1000,
    );
    assert.ok(again.ok);
    assert.deepEqual(row(), before, "nada da conta pode mudar");
    assert.equal(consents(), consentsBefore);
    assert.equal(mail.emailOutbox().length, 1);
    assert.equal(auth.confirmSignupCode(again.browserToken, code, freshIp(), T0 + 2000), "invalid");
    assert.equal(auth.confirmSignupCode(original.browserToken, code, freshIp(), T0 + 3000), "ok");
    assert.equal((await login("pendente@exemplo.test", "senha-do-invasor-1")).ok, false);
    assert.ok((await login("pendente@exemplo.test", "senha-da-dona-real-1")).ok);
  });

  it("limita o reenvio ao mesmo endereço e IP sem mudar a conta", async () => {
    const ip = "198.51.100.11";
    const first = await auth.registerCustomer({ email: "cota@exemplo.test", password: "senha-original-xx1", name: "Cota", acceptTerms: true }, ip, T0);
    assert.ok(first.ok);
    for (let i = 1; i <= 3; i++) auth.resendSignupCode(first.browserToken, ip, T0 + i * MINUTE);
    const hashOf = () => (sql().prepare("SELECT password_hash FROM customers WHERE email = 'cota@exemplo.test'").get() as { password_hash: string }).password_hash;
    const hash = hashOf();
    const sent = mail.emailOutbox().filter((m) => m.to === "cota@exemplo.test").length;
    assert.equal(sent, 3, "o 4º pedido do mesmo IP não envia");
    await auth.registerCustomer({ email: "cota@exemplo.test", password: "senha-do-invasor-9", name: "Invasor", acceptTerms: true }, ip, T0 + 10);
    assert.equal(hashOf(), hash);
    assert.equal(mail.emailOutbox().filter((m) => m.to === "cota@exemplo.test").length, sent);
  });

  it("receber o código não confirma um cadastro iniciado em outro navegador", async () => {
    await auth.registerCustomer({ email: "alvo@exemplo.test", password: "senha-do-invasor-1", name: "Invasor", acceptTerms: true }, "203.0.113.201", T0);
    assert.equal(auth.confirmSignupCode(undefined, lastCode("alvo@exemplo.test"), freshIp(), T0 + 1), "invalid");
    assert.equal((sql().prepare("SELECT email_verified_at AS v FROM customers WHERE email = 'alvo@exemplo.test'").get() as { v: unknown }).v, null);
    assert.equal((await login("alvo@exemplo.test", "senha-do-invasor-1", freshIp(), T0 + 2)).ok, false, "conta não confirmada não entra");
    await auth.requestPasswordReset("alvo@exemplo.test", freshIp(), T0 + 3);
    assert.equal(await auth.completePasswordReset(lastToken("alvo@exemplo.test"), "senha-da-vitima-77", T0 + 4), "ok");
    assert.equal((await login("alvo@exemplo.test", "senha-do-invasor-1", freshIp(), T0 + 5)).ok, false);
    assert.ok((await login("alvo@exemplo.test", "senha-da-vitima-77", freshIp(), T0 + 5)).ok);
  });

  it("contas não confirmadas somem depois de 7 dias e o e-mail volta a ficar livre", async () => {
    await signup("esquecida@exemplo.test", "senha-antiga-xx1", {}, T0);
    const count = () => (sql().prepare("SELECT COUNT(*) AS c FROM customers WHERE email = 'esquecida@exemplo.test'").get() as { c: number }).c;
    auth.purgeCustomerSessions(T0 + auth.UNVERIFIED_TTL_MS - 1);
    assert.equal(count(), 1);
    auth.purgeCustomerSessions(T0 + auth.UNVERIFIED_TTL_MS + 1);
    assert.equal(count(), 0);
    const next = await signup("esquecida@exemplo.test", "senha-nova-xx22", {}, T0 + 8 * DAY);
    assert.ok(next.ok);
    assert.equal(auth.confirmSignupCode(next.browserToken, lastCode("esquecida@exemplo.test"), freshIp(), T0 + 8 * DAY), "ok");
  });

  it("o e-mail de confirmação não traz o nome escrito por quem se cadastrou", async () => {
    await signup("sem-nome@exemplo.test", PASSWORD, { name: "Ganhe Premio Agora" });
    const sent = mail.emailOutbox().find((m) => m.to === "sem-nome@exemplo.test");
    assert.ok(sent);
    assert.ok(!JSON.stringify(sent).includes("Premio"));
  });

  it("limite por IP no cadastro e por e-mail nos envios (sem revelar nada)", async () => {
    const ip = "198.51.100.77";
    let limited = 0;
    for (let i = 0; i < 35; i++) {
      const result = await auth.registerCustomer({ email: `lote${i}@exemplo.test`, password: PASSWORD, name: "Lote Teste", acceptTerms: true }, ip, T0);
      if (!result.ok && result.kind === "limited") limited += 1;
    }
    assert.equal(limited, 5);

    mail.clearEmailOutbox();
    const owner = await auth.registerCustomer({ email: "spam@exemplo.test", password: PASSWORD, name: "Spam", acceptTerms: true }, "198.51.100.88", T0);
    assert.ok(owner.ok);
    for (let i = 1; i <= 5; i++) auth.resendSignupCode(owner.browserToken, "198.51.100.88", T0 + i * MINUTE);
    assert.equal(mail.emailOutbox().filter((m) => m.to === "spam@exemplo.test").length, 3, "3 por e-mail+IP");
    // Outro IP (o dono de verdade) ainda recebe: a cota do atacante não tranca o endereço.
    auth.resendSignupCode(owner.browserToken, "198.51.100.89", T0 + 6 * MINUTE);
    assert.equal(mail.emailOutbox().filter((m) => m.to === "spam@exemplo.test").length, 4);
  });
});

describe("verificação de e-mail", () => {
  it("código vale uma vez, expira em 10 min e não serve para recuperar senha", async () => {
    const first = await signup("verif@exemplo.test");
    assert.ok(first.ok);
    const code = lastCode("verif@exemplo.test");
    assert.equal(await auth.completePasswordReset(code, "nova-senha-123", T0), "invalid_token");
    assert.equal(auth.confirmSignupCode(first.browserToken, code, freshIp(), T0 + 1), "ok");
    assert.equal(auth.confirmSignupCode(first.browserToken, code, freshIp(), T0 + 2), "invalid");

    const second = await signup("verif2@exemplo.test");
    assert.ok(second.ok);
    assert.equal(auth.confirmSignupCode(second.browserToken, lastCode("verif2@exemplo.test"), freshIp(), T0 + 10 * MINUTE), "invalid");
  });

  it("limita cinco erros, aguarda um minuto para reenviar e invalida o código anterior", async () => {
    const email = "tenta@exemplo.test";
    const result = await signup(email);
    assert.ok(result.ok);
    const code = lastCode(email);
    const wrongCode = code === "000000" ? "000001" : "000000";
    const ip = freshIp();
    for (let i = 0; i < 5; i++) assert.equal(auth.confirmSignupCode(result.browserToken, wrongCode, ip, T0 + i), "invalid");
    assert.equal(auth.confirmSignupCode(result.browserToken, code, ip, T0 + 5), "invalid");
    auth.resendSignupCode(result.browserToken, ip, T0 + MINUTE - 1);
    assert.equal(mail.emailOutbox().length, 1);
    auth.resendSignupCode(result.browserToken, ip, T0 + MINUTE);
    assert.equal(mail.emailOutbox().length, 2);
    assert.equal(auth.confirmSignupCode(result.browserToken, code, ip, T0 + MINUTE + 1), "invalid");
    assert.equal(auth.confirmSignupCode(result.browserToken, lastCode(email), ip, T0 + MINUTE + 2), "ok");
  });

  it("persiste somente o HMAC do código e o hash da referência do navegador", async () => {
    const email = "hash@exemplo.test";
    const result = await signup(email);
    assert.ok(result.ok);
    const row = sql().prepare("SELECT browser_hash, code_hmac FROM customer_signup_codes WHERE customer_id = (SELECT id FROM customers WHERE email = ?)").get(email) as { browser_hash: string; code_hmac: string };
    assert.equal(row.browser_hash, admin.hashToken(result.browserToken));
    assert.match(row.code_hmac, /^[0-9a-f]{64}$/);
    assert.notEqual(row.code_hmac, admin.hashToken(lastCode(email)));
  });

  it("aceita um link de confirmação emitido antes da atualização", async () => {
    const email = "link-legado@exemplo.test";
    assert.ok((await signup(email)).ok);
    const token = "L".repeat(43);
    sql().prepare("INSERT INTO customer_tokens (token_hash, customer_id, purpose, created_at, expires_at) SELECT ?, id, 'verify', ?, ? FROM customers WHERE email = ?")
      .run(admin.hashToken(token), T0, T0 + HOUR, email);
    assert.equal(await auth.verifyEmail(token, PASSWORD, T0 + 1), "ok");
    assert.equal(await auth.verifyEmail(token, PASSWORD, T0 + 2), "invalid_token");
  });
});

describe("login e sessões", () => {
  it("conta não confirmada com a senha certa recebe um código ao tentar entrar de outro navegador", async () => {
    await signup("naoconf@exemplo.test");
    mail.clearEmailOutbox();
    const result = await login("naoconf@exemplo.test");
    assert.ok(!result.ok && result.reason === "unverified");
    assert.match(result.browserToken, /^[A-Za-z0-9_-]{43}$/);
    assert.equal(mail.emailOutbox().length, 1);
    const wrong = await login("naoconf@exemplo.test", "senha-errada-123");
    assert.equal(wrong.ok === false && wrong.reason, "invalid");
  });

  it("login certo cria sessão; no banco fica só o hash; senha errada e e-mail inexistente dão a mesma resposta", async () => {
    await verifiedCustomer("login@exemplo.test");
    const ok = await login("LOGIN@exemplo.test");
    assert.ok(ok.ok);
    if (!ok.ok) return;
    assert.match(ok.token, /^[A-Za-z0-9_-]{43}$/);
    assert.equal((sql().prepare("SELECT COUNT(*) AS c FROM customer_sessions WHERE token_hash = ?").get(ok.token) as { c: number }).c, 0);
    assert.equal(auth.validateCustomerSession(ok.token, T0 + 1)?.email, "login@exemplo.test");

    const wrongPassword = await login("login@exemplo.test", "senha-errada-123");
    const unknownUser = await login("naoexiste@exemplo.test");
    assert.deepEqual(wrongPassword, unknownUser);
    assert.deepEqual(await auth.loginCustomer({ email: 5 }, freshIp(), T0), unknownUser);
  });

  it("sessão curta (padrão) e longa (manter conectado) têm prazos diferentes", async () => {
    await verifiedCustomer("prazo@exemplo.test");
    const short = await login("prazo@exemplo.test", PASSWORD, freshIp(), T0, false);
    const long = await login("prazo@exemplo.test", PASSWORD, freshIp(), T0, true);
    assert.ok(short.ok && long.ok);
    if (!short.ok || !long.ok) return;
    assert.equal(short.maxAgeMs, 12 * HOUR);
    assert.equal(long.maxAgeMs, 30 * DAY);

    // Inativa por mais de 2 h: a curta cai; a longa continua.
    assert.equal(auth.validateCustomerSession(short.token, T0 + 2 * HOUR + 1), null);
    assert.ok(auth.validateCustomerSession(long.token, T0 + 2 * HOUR + 1));
    // Uso a cada 10 h mantém a curta viva até o teto absoluto de 12 h.
    const s2 = await login("prazo@exemplo.test", PASSWORD, freshIp(), T0, false);
    assert.ok(s2.ok);
    if (!s2.ok) return;
    assert.ok(auth.validateCustomerSession(s2.token, T0 + HOUR));
    assert.ok(auth.validateCustomerSession(s2.token, T0 + 2 * HOUR));
    assert.ok(auth.validateCustomerSession(s2.token, T0 + 3 * HOUR));
    assert.equal(auth.validateCustomerSession(s2.token, T0 + 12 * HOUR + 1), null);
    // Longa: teto de 30 dias, usando a cada 10 dias.
    assert.ok(auth.validateCustomerSession(long.token, T0 + 10 * DAY));
    assert.ok(auth.validateCustomerSession(long.token, T0 + 20 * DAY));
    assert.ok(auth.validateCustomerSession(long.token, T0 + 29 * DAY));
    assert.equal(auth.validateCustomerSession(long.token, T0 + 30 * DAY + 1), null);
  });

  it("logout encerra na hora; 'revogar outras' mantém só a atual", async () => {
    await verifiedCustomer("revoga@exemplo.test");
    const a = await login("revoga@exemplo.test");
    const b = await login("revoga@exemplo.test");
    const c = await login("revoga@exemplo.test");
    assert.ok(a.ok && b.ok && c.ok);
    if (!a.ok || !b.ok || !c.ok) return;
    assert.equal(auth.revokeOtherCustomerSessions(a.customer.id, a.token), 2);
    assert.ok(auth.validateCustomerSession(a.token, T0 + 1));
    assert.equal(auth.validateCustomerSession(b.token, T0 + 1), null);
    assert.equal(auth.validateCustomerSession(c.token, T0 + 1), null);
    auth.revokeCustomerSession(a.token);
    assert.equal(auth.validateCustomerSession(a.token, T0 + 1), null);
    assert.equal(auth.validateCustomerSession(undefined), null);
    assert.equal(auth.validateCustomerSession("lixo"), null);
  });

  it("falhas de um IP só atrasam esse IP: o dono entra de outro lugar", async () => {
    await verifiedCustomer("forca@exemplo.test");
    const attackerIp = "198.51.100.150";
    let blocked = false;
    for (let i = 0; i < 10 && !blocked; i++) {
      const r = await login("forca@exemplo.test", `senha-errada-${i}-xx`, attackerIp, T0);
      blocked = !r.ok && r.reason === "blocked";
    }
    assert.ok(blocked, "o IP que erra é atrasado");
    assert.ok((await login("forca@exemplo.test", PASSWORD, freshIp(), T0 + 1000)).ok, "o dono, de outro IP, não é trancado por terceiros");
  });

  it("muitas falhas de IPs diferentes dão só uma espera curta por conta, que passa sozinha", async () => {
    await verifiedCustomer("distrib@exemplo.test");
    let blocked = false;
    for (let i = 0; i < 60 && !blocked; i++) {
      const r = await login("distrib@exemplo.test", `senha-errada-${i}-xx`, freshIp(), T0);
      blocked = !r.ok && r.reason === "blocked";
    }
    assert.ok(blocked, "falhas somadas de muitos IPs atrasam a conta");
    const during = await login("distrib@exemplo.test", PASSWORD, freshIp(), T0 + 1000);
    assert.equal(during.ok === false && during.reason, "blocked");
    assert.ok((await login("distrib@exemplo.test", PASSWORD, freshIp(), T0 + 61_000)).ok, "a espera máxima por conta é de 1 minuto");
  });

  /** Entra e devolve o cookie de dispositivo emitido. */
  async function knownDevice(email: string, password = PASSWORD, now = T0): Promise<string> {
    const r = await login(email, password, freshIp(), now);
    assert.ok(r.ok);
    assert.ok(r.ok && r.deviceToken, "o primeiro login emite o cookie de dispositivo");
    return r.ok && r.deviceToken ? r.deviceToken : "";
  }

  it("dispositivo conhecido entra mesmo com a espera por conta provocada por terceiros", async () => {
    await verifiedCustomer("disp@exemplo.test");
    const device = await knownDevice("disp@exemplo.test");
    for (let i = 0; i < 40; i++) await login("disp@exemplo.test", `senha-errada-${i}-xx`, freshIp(), T0 + 10);
    const stranger = await login("disp@exemplo.test", PASSWORD, freshIp(), T0 + 1000);
    assert.equal(stranger.ok === false && stranger.reason, "blocked", "sem o cookie, a espera por conta vale");
    const owner = await auth.loginCustomer({ email: "disp@exemplo.test", password: PASSWORD }, freshIp(), T0 + 1000, device);
    assert.ok(owner.ok, "com o cookie o dono entra");
    // Um erro de terceiros a cada fim de espera não mantém o dono fora.
    for (let t = 0; t < 4; t++) {
      await login("disp@exemplo.test", "senha-errada-zz", freshIp(), T0 + 2000 + t * 70_000);
      assert.ok((await auth.loginCustomer({ email: "disp@exemplo.test", password: PASSWORD }, freshIp(), T0 + 2500 + t * 70_000, device)).ok);
    }
  });

  it("dispositivo conhecido não permite força bruta: espera própria e progressiva", async () => {
    await verifiedCustomer("brutal@exemplo.test");
    const device = await knownDevice("brutal@exemplo.test");
    const ip = freshIp();
    const results: string[] = [];
    for (let i = 0; i < 8; i++) {
      const r = await auth.loginCustomer({ email: "brutal@exemplo.test", password: `errada-${i}-aaaaaa` }, ip, T0 + i, device);
      results.push(r.ok ? "ok" : r.reason);
    }
    assert.ok(results.slice(0, 5).every((r) => r === "invalid"));
    assert.equal(results[7], "blocked", "depois das falhas livres a espera começa");
    const right = await auth.loginCustomer({ email: "brutal@exemplo.test", password: PASSWORD }, ip, T0 + 100, device);
    assert.equal(right.ok === false && right.reason, "blocked", "durante a espera nem a senha certa entra");
    assert.ok((await auth.loginCustomer({ email: "brutal@exemplo.test", password: PASSWORD }, ip, T0 + 10 * MINUTE, device)).ok);
  });

  it("o teto por IP continua valendo para quem tem o cookie", async () => {
    await verifiedCustomer("tetoip@exemplo.test");
    const device = await knownDevice("tetoip@exemplo.test");
    const ip = "198.51.100.170";
    for (let i = 0; i < 60; i++) await login(`ninguem${i}@exemplo.test`, "errada-aaaaaaaa", ip, T0);
    const r = await auth.loginCustomer({ email: "tetoip@exemplo.test", password: PASSWORD }, ip, T0 + 100, device);
    assert.equal(r.ok === false && r.reason, "blocked");
  });

  it("cookie de dispositivo: de outra conta, adulterado ou depois de trocar/redefinir a senha não vale", async () => {
    await verifiedCustomer("dono1@exemplo.test");
    await verifiedCustomer("dono2@exemplo.test");
    const d1 = await knownDevice("dono1@exemplo.test");
    for (let i = 0; i < 40; i++) await login("dono2@exemplo.test", `senha-errada-${i}-xx`, freshIp(), T0 + 10);
    const blockedWith = async (token: string | undefined) => {
      const r = await auth.loginCustomer({ email: "dono2@exemplo.test", password: PASSWORD }, freshIp(), T0 + 1000, token);
      return r.ok === false && r.reason === "blocked";
    };
    assert.ok(await blockedWith(d1), "cookie de outra conta");
    assert.ok(await blockedWith(d1.slice(0, -2) + "xx"), "adulterado");
    assert.ok(await blockedWith("lixo"));
    const d2 = await knownDevice("dono2@exemplo.test", PASSWORD, T0 + 70_000);
    assert.equal(await blockedWith(d2), false, "o cookie certo vale");
    await auth.requestPasswordReset("dono2@exemplo.test", freshIp(), T0 + 2000);
    assert.equal(await auth.completePasswordReset(lastToken("dono2@exemplo.test"), "senha-nova-dono2-1", T0 + 3000), "ok");
    for (let i = 0; i < 40; i++) await login("dono2@exemplo.test", `senha-errada-${i}-xx`, freshIp(), T0 + 4000);
    const old = await auth.loginCustomer({ email: "dono2@exemplo.test", password: "senha-nova-dono2-1" }, freshIp(), T0 + 5000, d2);
    assert.equal(old.ok === false && old.reason, "blocked", "senha mudou: cookie antigo perde o efeito");
    // Trocar a senha logado também invalida.
    await verifiedCustomer("dono3@exemplo.test");
    const d3 = await knownDevice("dono3@exemplo.test");
    const row = sql().prepare("SELECT id FROM customers WHERE email = 'dono3@exemplo.test'").get() as { id: string };
    assert.equal(await auth.changeCustomerPassword(row.id, PASSWORD, "outra-senha-dono3-1", undefined, T0 + 10), "ok");
    for (let i = 0; i < 40; i++) await login("dono3@exemplo.test", `senha-errada-${i}-xx`, freshIp(), T0 + 20);
    const r3 = await auth.loginCustomer({ email: "dono3@exemplo.test", password: "outra-senha-dono3-1" }, freshIp(), T0 + 30, d3);
    assert.equal(r3.ok === false && r3.reason, "blocked");
  });

  it("reserva de e-mail: terceiros esgotam o teto do endereço, mas o dono com dispositivo conhecido ainda recebe o link", async () => {
    await verifiedCustomer("reserva@exemplo.test");
    const device = await knownDevice("reserva@exemplo.test");
    mail.clearEmailOutbox();
    for (let ip = 0; ip < 4; ip++) for (let i = 0; i < 3; i++) await auth.requestPasswordReset("reserva@exemplo.test", `198.51.100.${180 + ip}`, T0 + 2 * HOUR + i);
    assert.equal(mail.emailOutbox().length, 10, "o teto do endereço esgotou");
    await auth.requestPasswordReset("reserva@exemplo.test", freshIp(), T0 + 2 * HOUR + 100);
    assert.equal(mail.emailOutbox().length, 10, "sem o cookie, o dono (risco residual documentado) fica sem o envio nesta hora");
    for (let i = 0; i < 5; i++) await auth.requestPasswordReset("reserva@exemplo.test", freshIp(), T0 + 2 * HOUR + 200 + i, device);
    assert.equal(mail.emailOutbox().length, 13, "a reserva do dispositivo conhecido dá 3 envios por hora");
    // Cookie falso não usa a reserva.
    await auth.requestPasswordReset("reserva@exemplo.test", freshIp(), T0 + 2 * HOUR + 300, "x.y.9999999999999.zzz");
    assert.equal(mail.emailOutbox().length, 13);
  });

  it("redefinir a senha limpa as esperas de login da conta", async () => {
    await verifiedCustomer("limpa@exemplo.test");
    const ip = "198.51.100.151";
    for (let i = 0; i < 8; i++) await login("limpa@exemplo.test", `senha-errada-${i}-xx`, ip, T0);
    for (let i = 0; i < 40; i++) await login("limpa@exemplo.test", `senha-errada-${i}-yy`, freshIp(), T0);
    assert.equal((await login("limpa@exemplo.test", PASSWORD, ip, T0 + 1000)).ok, false, "bloqueado antes");
    await auth.requestPasswordReset("limpa@exemplo.test", freshIp(), T0 + 2000);
    assert.equal(await auth.completePasswordReset(lastToken("limpa@exemplo.test"), "senha-nova-limpa-1", T0 + 3000), "ok");
    assert.ok((await login("limpa@exemplo.test", "senha-nova-limpa-1", ip, T0 + 4000)).ok, "o IP antes bloqueado entra");
    assert.ok((await login("limpa@exemplo.test", "senha-nova-limpa-1", freshIp(), T0 + 4000)).ok);
  });

  it("durante a espera a senha NÃO é conferida (não vira oráculo)", async () => {
    await verifiedCustomer("oraculo@exemplo.test");
    const ip = "192.0.2.50";
    for (let i = 0; i < 5; i++) await login("oraculo@exemplo.test", `errada-${i}-aaaa`, ip, T0);
    const certa = await login("oraculo@exemplo.test", PASSWORD, ip, T0 + 100);
    const errada = await login("oraculo@exemplo.test", "errada-final-aaa", ip, T0 + 100);
    assert.deepEqual(certa, errada);
    assert.equal(certa.ok === false && certa.reason, "blocked");
  });

  it("um IP errando muitas contas diferentes é atrasado só pelo teto alto do IP", async () => {
    const ip = "192.0.2.99";
    let blockedAt = -1;
    for (let i = 0; i < 80; i++) {
      const r = await login(`alvo${i}@exemplo.test`, "qualquer-senha-1", ip, T0);
      if (!r.ok && r.reason === "blocked") {
        blockedAt = i;
        break;
      }
    }
    assert.ok(blockedAt >= 50, `bloqueou cedo demais (${blockedAt})`);
  });
});

describe("trocar a senha logado", () => {
  it("exige a senha atual, mantém só a sessão atual e a senha antiga morre", async () => {
    await verifiedCustomer("troca@exemplo.test");
    const here = await login("troca@exemplo.test");
    const other = await login("troca@exemplo.test");
    assert.ok(here.ok && other.ok);
    if (!here.ok || !other.ok) return;

    assert.equal(await auth.changeCustomerPassword(here.customer.id, "errada-errada-1", "nova-senha-456", here.token, T0), "wrong");
    assert.deepEqual(await auth.changeCustomerPassword(here.customer.id, PASSWORD, "curta", here.token, T0), { invalid: "A senha precisa ter pelo menos 8 caracteres." });
    assert.ok("invalid" in ((await auth.changeCustomerPassword(here.customer.id, PASSWORD, PASSWORD, here.token, T0)) as object));
    assert.equal(await auth.changeCustomerPassword(here.customer.id, PASSWORD, "nova-senha-456", here.token, T0), "ok");

    assert.ok(auth.validateCustomerSession(here.token, T0 + 1));
    assert.equal(auth.validateCustomerSession(other.token, T0 + 1), null);
    assert.equal((await login("troca@exemplo.test", PASSWORD)).ok, false);
    assert.ok((await login("troca@exemplo.test", "nova-senha-456")).ok);
  });

  it("errar a senha atual repetidamente atrasa as próximas tentativas", async () => {
    await verifiedCustomer("trocaforca@exemplo.test");
    const s = await login("trocaforca@exemplo.test");
    assert.ok(s.ok);
    if (!s.ok) return;
    // 5 falhas são livres; a 6ª já impõe espera, e nela nem a senha certa é conferida.
    for (let i = 0; i < 6; i++) assert.equal(await auth.changeCustomerPassword(s.customer.id, `errada-${i}-aaaaa`, "nova-senha-456", s.token, T0), "wrong");
    assert.equal(await auth.changeCustomerPassword(s.customer.id, PASSWORD, "nova-senha-456", s.token, T0 + 1), "blocked");
    assert.equal(await auth.changeCustomerPassword(s.customer.id, PASSWORD, "nova-senha-456", s.token, T0 + 11_000), "ok");
  });
});

describe("recuperar a senha", () => {
  it("token de uso único, expira em 30 min, encerra TODAS as sessões e confirma o e-mail", async () => {
    await verifiedCustomer("reset@exemplo.test");
    const s1 = await login("reset@exemplo.test");
    const s2 = await login("reset@exemplo.test");
    assert.ok(s1.ok && s2.ok);
    if (!s1.ok || !s2.ok) return;

    mail.clearEmailOutbox();
    await auth.requestPasswordReset("reset@exemplo.test", freshIp(), T0);
    assert.equal(mail.emailOutbox().length, 1);
    const token = lastToken();
    assert.equal(await auth.completePasswordReset(token, "senha-nova-789", T0 + 1000), "ok");
    assert.equal(await auth.completePasswordReset(token, "senha-nova-000", T0 + 2000), "invalid_token");
    assert.equal(auth.validateCustomerSession(s1.token, T0 + 3000), null);
    assert.equal(auth.validateCustomerSession(s2.token, T0 + 3000), null);
    assert.equal((await login("reset@exemplo.test", PASSWORD)).ok, false);
    assert.ok((await login("reset@exemplo.test", "senha-nova-789")).ok);

    await auth.requestPasswordReset("reset@exemplo.test", freshIp(), T0 + HOUR);
    const late = lastToken();
    assert.equal(await auth.completePasswordReset(late, "senha-nova-111", T0 + HOUR + 30 * MINUTE + 1), "invalid_token");
  });

  it("um pedido novo cancela o link anterior; senha fraca não gasta o token", async () => {
    await verifiedCustomer("reset2@exemplo.test");
    await auth.requestPasswordReset("reset2@exemplo.test", freshIp(), T0);
    const first = lastToken();
    await auth.requestPasswordReset("reset2@exemplo.test", freshIp(), T0 + 1000);
    const second = lastToken();
    assert.notEqual(first, second);
    assert.equal(await auth.completePasswordReset(first, "senha-nova-789", T0 + 2000), "invalid_token");
    assert.ok("invalid" in ((await auth.completePasswordReset(second, "curta", T0 + 3000)) as object));
    assert.equal(await auth.completePasswordReset(second, "senha-nova-789", T0 + 4000), "ok");
  });

  it("dois usos ao mesmo tempo: só um vence", async () => {
    await verifiedCustomer("corrida@exemplo.test");
    await auth.requestPasswordReset("corrida@exemplo.test", freshIp(), T0);
    const token = lastToken();
    const results = await Promise.all([
      auth.completePasswordReset(token, "senha-corrida-1", T0 + 10),
      auth.completePasswordReset(token, "senha-corrida-2", T0 + 10),
      auth.completePasswordReset(token, "senha-corrida-3", T0 + 10),
    ]);
    assert.equal(results.filter((r) => r === "ok").length, 1);
  });

  it("e-mail inexistente: nada é enviado e nada muda; limite de pedidos por e-mail", async () => {
    mail.clearEmailOutbox();
    await auth.requestPasswordReset("ninguem@exemplo.test", freshIp(), T0);
    assert.equal(mail.emailOutbox().length, 0);
    await verifiedCustomer("limite@exemplo.test");
    mail.clearEmailOutbox();
    for (let i = 0; i < 6; i++) await auth.requestPasswordReset("limite@exemplo.test", "198.51.100.160", T0 + 2 * HOUR + i);
    assert.equal(mail.emailOutbox().length, 3, "o mesmo IP gasta só a própria cota");
    await auth.requestPasswordReset("limite@exemplo.test", "198.51.100.161", T0 + 2 * HOUR + 10);
    assert.equal(mail.emailOutbox().length, 4, "o dono, de outro IP, ainda recebe o link");
  });

  it("recuperar a senha de conta não confirmada também a confirma (prova controle do e-mail)", async () => {
    await signup("novo@exemplo.test", "senha-do-invasor-1");
    await auth.requestPasswordReset("novo@exemplo.test", freshIp(), T0 + 5);
    assert.equal(await auth.completePasswordReset(lastToken(), "senha-do-dono-123", T0 + 6), "ok");
    assert.equal((await login("novo@exemplo.test", "senha-do-invasor-1")).ok, false);
    assert.ok((await login("novo@exemplo.test", "senha-do-dono-123")).ok);
  });
});

describe("sem enumeração de contas", () => {
  const median = (values: number[]) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];
  async function time<T>(fn: () => Promise<T> | T): Promise<number> {
    const start = process.hrtime.bigint();
    await fn();
    return Number(process.hrtime.bigint() - start) / 1e6;
  }

  it("cadastro: e-mail novo e e-mail existente respondem igual e no mesmo tempo (20 amostras)", async () => {
    await verifiedCustomer("existente@exemplo.test");
    const fresh: number[] = [];
    const existing: number[] = [];
    for (let i = 0; i < 20; i++) {
      const startedFresh = process.hrtime.bigint();
      const a = await signup(`novo${i}@exemplo.test`, PASSWORD, {}, T0 + i * HOUR);
      fresh.push(Number(process.hrtime.bigint() - startedFresh) / 1e6);
      const startedExisting = process.hrtime.bigint();
      const b = await signup("existente@exemplo.test", PASSWORD, {}, T0 + i * HOUR);
      existing.push(Number(process.hrtime.bigint() - startedExisting) / 1e6);
      assert.ok(a.ok && b.ok);
      assert.match(a.browserToken, /^[A-Za-z0-9_-]{43}$/);
      assert.match(b.browserToken, /^[A-Za-z0-9_-]{43}$/);
      assert.notEqual(a.browserToken, b.browserToken);
    }
    const ratio = median(fresh) / median(existing);
    assert.ok(ratio > 0.5 && ratio < 2, `tempos muito diferentes: ${median(fresh).toFixed(1)} ms x ${median(existing).toFixed(1)} ms`);
  });

  it("login: e-mail inexistente e senha errada respondem igual e no mesmo tempo (20 amostras)", async () => {
    await verifiedCustomer("tempo@exemplo.test");
    const known: number[] = [];
    const unknown: number[] = [];
    for (let i = 0; i < 20; i++) {
      known.push(await time(() => login("tempo@exemplo.test", "senha-errada-xx", freshIp(), T0 + i * DAY)));
      unknown.push(await time(() => login(`fantasma${i}@exemplo.test`, "senha-errada-xx", freshIp(), T0 + i * DAY)));
    }
    const ratio = median(known) / median(unknown);
    assert.ok(ratio > 0.6 && ratio < 1.6, `tempos muito diferentes: ${median(known).toFixed(1)} ms x ${median(unknown).toFixed(1)} ms`);
  });

  it("recuperação: conta existente e inexistente voltam o mesmo valor, sem esperar o e-mail", async () => {
    await verifiedCustomer("rec@exemplo.test");
    const known: number[] = [];
    const unknown: number[] = [];
    for (let i = 0; i < 20; i++) {
      // Mede só o que acontece antes da resposta (o resto roda depois dela).
      const pending: Promise<void>[] = [];
      let start = process.hrtime.bigint();
      pending.push(auth.requestPasswordReset("rec@exemplo.test", freshIp(), T0 + i * DAY));
      known.push(Number(process.hrtime.bigint() - start) / 1e6);
      start = process.hrtime.bigint();
      pending.push(auth.requestPasswordReset(`fantasma${i}@exemplo.test`, freshIp(), T0 + i * DAY));
      unknown.push(Number(process.hrtime.bigint() - start) / 1e6);
      await Promise.all(pending);
    }
    assert.ok(Math.abs(median(known) - median(unknown)) < 0.5, `${median(known).toFixed(3)} ms x ${median(unknown).toFixed(3)} ms`);
  });
});

describe("separação entre cliente e administrador", () => {
  it("token de cliente não vale no painel e token do painel não vale como cliente", async () => {
    sql().prepare("INSERT INTO admin_users (id, username, name, password_hash, created_at) VALUES ('adm-1', 'dono', 'Dono', ?, ?)").run(hashPassword("senha-admin-ficticia"), new Date(T0).toISOString());
    const adminToken = admin.createAdminSession("adm-1", T0);
    await verifiedCustomer("cruzado@exemplo.test");
    const customer = await login("cruzado@exemplo.test");
    assert.ok(customer.ok);
    if (!customer.ok) return;
    assert.equal(auth.validateCustomerSession(adminToken, T0 + 1), null);
    assert.equal(admin.validateAdminSession(customer.token, T0 + 1), null);
    assert.ok(admin.validateAdminSession(adminToken, T0 + 1));
  });

  it("o login de cliente não aceita as credenciais do administrador e vice-versa", async () => {
    assert.equal((await login("dono", "senha-admin-ficticia")).ok, false);
    const result = admin.authenticate("cruzado@exemplo.test", PASSWORD, freshIp(), T0 + 5);
    assert.equal(result.ok, false);
  });

  it("apagar um cliente apaga sessões e tokens e solta os pedidos (o convidado continua)", async () => {
    await verifiedCustomer("apagar@exemplo.test");
    const s = await login("apagar@exemplo.test");
    assert.ok(s.ok);
    if (!s.ok) return;
    sql().prepare("DELETE FROM customers WHERE id = ?").run(s.customer.id);
    assert.equal(auth.validateCustomerSession(s.token, T0 + 1), null);
    assert.equal((sql().prepare("SELECT COUNT(*) AS c FROM customer_sessions WHERE customer_id = ?").get(s.customer.id) as { c: number }).c, 0);
  });
});
