import { randomBytes, randomUUID } from "node:crypto";
import { z } from "zod";
import {
  blockedSeconds,
  clearLimit,
  hashToken,
  IP_POLICY,
  PAIR_POLICY,
  PASSWORD_CHANGE_POLICY,
  registerFailure,
  withinWindowLimit,
  type BackoffPolicy,
} from "./admin-security.ts";
import { existingAccountMessage, resetPasswordMessage, verifyEmailMessage } from "./customer-emails.ts";
import { getDb } from "./db.ts";
import { sendEmail, type EmailMessage } from "./email.ts";
import { hashPasswordAsync, needsRehash, verifyPasswordAsync } from "./password-async.ts";
import { normalizePhone } from "./phone.ts";

/* ---------- Regras e constantes ---------- */

/** Versões dos textos aceitos no cadastro. Trocar aqui quando os textos oficiais forem publicados. */
export const TERMS_VERSION = "termos-rascunho-2026-12";
export const PRIVACY_VERSION = "privacidade-rascunho-2026-12";

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

/** Sessão curta (padrão) e longa ("manter conectado"). */
export const SESSION_SHORT = { absoluteMs: 12 * HOUR, idleMs: 2 * HOUR } as const;
export const SESSION_LONG = { absoluteMs: 30 * DAY, idleMs: 14 * DAY } as const;
const TOUCH_INTERVAL_MS = 60 * 1000;
const TOKEN_FORMAT = /^[A-Za-z0-9_-]{43}$/;

export const RESET_TOKEN_MS = 30 * 60 * 1000;
export const VERIFY_TOKEN_MS = 24 * HOUR;

/** Contas não confirmadas somem depois deste prazo (libera o e-mail e limpa cadastros esquecidos). */
export const UNVERIFIED_TTL_MS = 7 * DAY;

/**
 * Teto por conta, somando todos os IPs: bem mais folgado que o do par conta+IP e com espera curta,
 * para que terceiros não consigam trancar o dono (o limite firme é por conta+IP).
 */
export const ACCOUNT_POLICY: BackoffPolicy = { free: 30, baseMs: 5 * 1000, capMs: 60 * 1000, forgetMs: 30 * 60 * 1000 };

export const sessionRules = (remember: boolean) => (remember ? SESSION_LONG : SESSION_SHORT);

/* ---------- Validação (zod, no servidor) ---------- */

const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(254)
  .pipe(z.email({ message: "Informe um e-mail válido." }));

export const passwordSchema = z
  .string()
  .min(8, "A senha precisa ter pelo menos 8 caracteres.")
  .max(128, "A senha pode ter no máximo 128 caracteres.");

const nameSchema = z
  .string()
  .trim()
  .min(2, "Informe seu nome.")
  .max(80, "O nome pode ter no máximo 80 caracteres.")
  // eslint-disable-next-line no-control-regex
  .refine((value) => !/[\u0000-\u001f\u007f<>\u200e\u200f\u202a-\u202e\u2066-\u2069]/.test(value), "O nome tem caracteres não permitidos.");

const phoneSchema = z
  .string()
  .trim()
  .optional()
  .transform((value, ctx) => {
    if (!value) return null;
    const normalized = normalizePhone(value);
    if (!normalized) {
      ctx.addIssue({ code: "custom", message: "Informe o WhatsApp com DDD (10 ou 11 números)." });
      return z.NEVER;
    }
    return normalized;
  });

export const signupSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
  name: nameSchema,
  phone: phoneSchema,
  acceptTerms: z.literal(true, { message: "É preciso aceitar os Termos de Uso e a Política de Privacidade." }),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().max(254),
  password: z.string().min(1).max(128),
  remember: z.boolean().optional().default(false),
});

export function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form");
    out[key] ??= issue.message;
  }
  return out;
}

export function normalizeEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

/* ---------- Cliente ---------- */

export interface Customer {
  id: string;
  email: string;
  name: string;
  phone: string | null;
  emailVerified: boolean;
}

interface CustomerRow {
  id: string;
  email: string;
  name: string;
  phone: string | null;
  password_hash: string;
  email_verified_at: number | null;
}

function toCustomer(row: CustomerRow): Customer {
  return { id: row.id, email: row.email, name: row.name, phone: row.phone, emailVerified: row.email_verified_at !== null };
}

function findByEmail(email: string): CustomerRow | undefined {
  return getDb().prepare("SELECT id, email, name, phone, password_hash, email_verified_at FROM customers WHERE email = ?").get(email) as
    | CustomerRow
    | undefined;
}

function findById(id: string): CustomerRow | undefined {
  return getDb().prepare("SELECT id, email, name, phone, password_hash, email_verified_at FROM customers WHERE id = ?").get(id) as
    | CustomerRow
    | undefined;
}

let dummyHash: Promise<string> | undefined;
/** Hash fictício: quem não existe gasta o mesmo tempo de verificação. */
function fakeHash(): Promise<string> {
  dummyHash ??= hashPasswordAsync(randomBytes(12).toString("hex"));
  return dummyHash;
}

/** E-mail em segundo plano: a resposta ao visitante não depende do tempo do provedor. */
function queueEmail(message: EmailMessage): void {
  void sendEmail(message).then(
    (result) => {
      if (!result.ok) console.warn(`[cliente] e-mail não enviado: ${result.reason}`);
    },
    () => console.warn("[cliente] e-mail não enviado: erro inesperado"),
  );
}

/* ---------- Tokens de uso único (só o hash fica no banco) ---------- */

function issueToken(customerId: string, purpose: "reset" | "verify", ttlMs: number, now: number): string {
  const db = getDb();
  const token = randomBytes(32).toString("base64url");
  db.transaction(() => {
    // Um pedido novo cancela os anteriores do mesmo tipo.
    db.prepare("UPDATE customer_tokens SET used_at = ? WHERE customer_id = ? AND purpose = ? AND used_at IS NULL").run(now, customerId, purpose);
    db.prepare("INSERT INTO customer_tokens (token_hash, customer_id, purpose, created_at, expires_at) VALUES (?, ?, ?, ?, ?)").run(
      hashToken(token),
      customerId,
      purpose,
      now,
      now + ttlMs,
    );
  })();
  return token;
}

/** Consome o token de forma atômica: dois usos ao mesmo tempo, só um vence. */
function consumeToken(token: string, purpose: "reset" | "verify", now: number): string | null {
  if (!TOKEN_FORMAT.test(token)) return null;
  const db = getDb();
  const tokenHash = hashToken(token);
  return db.transaction(() => {
    const row = db.prepare("SELECT customer_id FROM customer_tokens WHERE token_hash = ? AND purpose = ?").get(tokenHash, purpose) as
      | { customer_id: string }
      | undefined;
    if (!row) return null;
    const changed = db
      .prepare("UPDATE customer_tokens SET used_at = ? WHERE token_hash = ? AND used_at IS NULL AND expires_at > ?")
      .run(now, tokenHash, now).changes;
    return changed === 1 ? row.customer_id : null;
  })();
}

export function purgeCustomerTokens(now = Date.now()): void {
  getDb().prepare("DELETE FROM customer_tokens WHERE expires_at <= ? OR used_at IS NOT NULL AND used_at <= ?").run(now - DAY, now - DAY);
}

/* ---------- Cadastro ---------- */

export type SignupResult =
  | { ok: true } // sempre a mesma resposta, exista ou não a conta
  | { ok: false; kind: "invalid"; errors: Record<string, string> }
  | { ok: false; kind: "limited" };

// Limites generosos por IP (o IP pode ser compartilhado) e por e-mail (evita bombardear a caixa de alguém).
const SIGNUP_PER_IP = { max: 30, windowMs: HOUR };
const RESET_PER_IP = { max: 40, windowMs: HOUR };
// Cota de e-mails por tipo (verificação, redefinição, aviso de conta existente), em dois níveis:
// poucos por (endereço + IP) e um teto maior por endereço. Quem insiste de um só IP gasta só a própria cota
// e não deixa o dono sem receber o link.
const MAIL_PER_PAIR = { max: 3, windowMs: HOUR };
const MAIL_PER_ADDRESS = { max: 10, windowMs: HOUR };

type MailKind = "verify" | "reset" | "notice";

function mayEmail(kind: MailKind, address: string, ip: string, now: number): boolean {
  return (
    withinWindowLimit(`mail:${kind}:pair:${address}|${ip}`, MAIL_PER_PAIR.max, MAIL_PER_PAIR.windowMs, now) &&
    withinWindowLimit(`mail:${kind}:email:${address}`, MAIL_PER_ADDRESS.max, MAIL_PER_ADDRESS.windowMs, now)
  );
}

/** Roda o trabalho depois que a resposta já saiu: o tempo da resposta não depende de a conta existir. */
function afterResponse(work: () => void): Promise<void> {
  return new Promise((resolve) => {
    setImmediate(() => {
      try {
        work();
      } catch {
        console.warn("[cliente] tarefa em segundo plano falhou");
      }
      resolve();
    });
  });
}

export async function registerCustomer(input: unknown, ip: string, now = Date.now()): Promise<SignupResult> {
  const parsed = signupSchema.safeParse(input);
  if (!parsed.success) return { ok: false, kind: "invalid", errors: fieldErrors(parsed.error) };
  if (!withinWindowLimit(`signup:ip:${ip}`, SIGNUP_PER_IP.max, SIGNUP_PER_IP.windowMs, now)) return { ok: false, kind: "limited" };

  const { email, password, name, phone } = parsed.data;
  // O hash é calculado em todos os casos: o tempo de resposta não diz se o e-mail já existia.
  const passwordHash = await hashPasswordAsync(password);
  const db = getDb();
  const existing = findByEmail(email);

  if (existing) {
    // Conta que já existe: NADA muda (senha, nome, telefone). Cadastro repetido não toma conta de ninguém.
    if (existing.email_verified_at) {
      if (mayEmail("notice", email, ip, now)) queueEmail(existingAccountMessage(email));
    } else if (mayEmail("verify", email, ip, now)) {
      // Ainda não confirmada: só reenvia o link. Para confirmar, quem abre o link precisa saber a senha da conta.
      queueEmail(verifyEmailMessage(email, issueToken(existing.id, "verify", VERIFY_TOKEN_MS, now)));
    }
    return { ok: true };
  }

  let customerId: string;
  try {
    customerId = db.transaction(() => {
      const id = `cli-${randomUUID()}`;
      db.prepare("INSERT INTO customers (id, email, name, phone, password_hash, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)").run(
        id,
        email,
        name,
        phone,
        passwordHash,
        now,
        now,
      );
      const consent = db.prepare("INSERT INTO customer_consents (customer_id, kind, version, accepted_at) VALUES (?, ?, ?, ?)");
      consent.run(id, "terms", TERMS_VERSION, now);
      consent.run(id, "privacy", PRIVACY_VERSION, now);
      return id;
    })();
  } catch {
    // Dois cadastros iguais ao mesmo tempo: o segundo cai aqui e recebe a mesma resposta.
    return { ok: true };
  }
  if (mayEmail("verify", email, ip, now)) queueEmail(verifyEmailMessage(email, issueToken(customerId, "verify", VERIFY_TOKEN_MS, now)));
  return { ok: true };
}

/* ---------- Verificação de e-mail ---------- */

export type VerifyEmailResult = "ok" | "invalid_token" | "wrong_password" | "blocked";

function peekToken(token: string, purpose: "reset" | "verify", now: number): string | null {
  if (!TOKEN_FORMAT.test(token)) return null;
  const row = getDb()
    .prepare("SELECT customer_id FROM customer_tokens WHERE token_hash = ? AND purpose = ? AND used_at IS NULL AND expires_at > ?")
    .get(hashToken(token), purpose, now) as { customer_id: string } | undefined;
  return row?.customer_id ?? null;
}

/**
 * Confirma o e-mail. Além do link, exige a senha da conta: assim quem abre o link só confirma
 * uma conta cuja senha conhece. Senha errada não gasta o link (com limite de tentativas).
 */
export async function verifyEmail(token: string, password: string, now = Date.now()): Promise<VerifyEmailResult> {
  const customerId = peekToken(token, "verify", now);
  if (!customerId) return "invalid_token";
  const found = findById(customerId);
  if (!found) return "invalid_token";
  const key = `cverify:customer:${customerId}`;
  if (blockedSeconds([key], now) > 0) return "blocked";
  const valid = typeof password === "string" && password.length >= 1 && password.length <= 128 && (await verifyPasswordAsync(password, found.password_hash));
  if (!valid) {
    registerFailure(key, PASSWORD_CHANGE_POLICY, now);
    return "wrong_password";
  }
  if (consumeToken(token, "verify", now) !== customerId) return "invalid_token";
  clearLimit(key);
  getDb().prepare("UPDATE customers SET email_verified_at = COALESCE(email_verified_at, ?), updated_at = ? WHERE id = ?").run(now, now, customerId);
  return "ok";
}

/** Reenvia o link. Resposta sempre igual: não revela se a conta existe (o trabalho roda depois da resposta). */
export function resendVerification(rawEmail: string, ip: string, now = Date.now()): Promise<void> {
  if (!withinWindowLimit(`reset:ip:${ip}`, RESET_PER_IP.max, RESET_PER_IP.windowMs, now)) return Promise.resolve();
  const email = normalizeEmail(rawEmail);
  return afterResponse(() => {
    const row = findByEmail(email);
    if (!row || row.email_verified_at || !mayEmail("verify", email, ip, now)) return;
    queueEmail(verifyEmailMessage(email, issueToken(row.id, "verify", VERIFY_TOKEN_MS, now)));
  });
}

/* ---------- Sessões ---------- */

export function createCustomerSession(customerId: string, remember: boolean, now = Date.now()): string {
  const token = randomBytes(32).toString("base64url");
  getDb()
    .prepare("INSERT INTO customer_sessions (token_hash, customer_id, remember, created_at, expires_at, last_used_at) VALUES (?, ?, ?, ?, ?, ?)")
    .run(hashToken(token), customerId, remember ? 1 : 0, now, now + sessionRules(remember).absoluteMs, now);
  purgeCustomerSessions(now);
  return token;
}

export function purgeCustomerSessions(now = Date.now()): void {
  const db = getDb();
  db.prepare("DELETE FROM customer_sessions WHERE expires_at <= ?").run(now);
  db.prepare("DELETE FROM customer_sessions WHERE remember = 0 AND last_used_at <= ?").run(now - SESSION_SHORT.idleMs);
  db.prepare("DELETE FROM customer_sessions WHERE remember = 1 AND last_used_at <= ?").run(now - SESSION_LONG.idleMs);
  purgeCustomerTokens(now);
  db.prepare("DELETE FROM customers WHERE email_verified_at IS NULL AND created_at <= ?").run(now - UNVERIFIED_TTL_MS);
}

/** Devolve o cliente dono do token, ou null se não existe, expirou ou ficou inativo. */
export function validateCustomerSession(token: string | undefined, now = Date.now()): Customer | null {
  if (!token || !TOKEN_FORMAT.test(token)) return null;
  const db = getDb();
  const tokenHash = hashToken(token);
  const row = db.prepare("SELECT customer_id, remember, expires_at, last_used_at FROM customer_sessions WHERE token_hash = ?").get(tokenHash) as
    | { customer_id: string; remember: number; expires_at: number; last_used_at: number }
    | undefined;
  if (!row) return null;
  if (row.expires_at <= now || now - row.last_used_at >= sessionRules(row.remember === 1).idleMs) {
    db.prepare("DELETE FROM customer_sessions WHERE token_hash = ?").run(tokenHash);
    return null;
  }
  const customer = findById(row.customer_id);
  if (!customer) return null;
  if (now - row.last_used_at >= TOUCH_INTERVAL_MS) {
    db.prepare("UPDATE customer_sessions SET last_used_at = ? WHERE token_hash = ?").run(now, tokenHash);
  }
  return toCustomer(customer);
}

export function revokeCustomerSession(token: string | undefined): void {
  if (!token) return;
  getDb().prepare("DELETE FROM customer_sessions WHERE token_hash = ?").run(hashToken(token));
}

/** Encerra todas as sessões do cliente, menos a indicada. */
export function revokeOtherCustomerSessions(customerId: string, keepToken: string | undefined): number {
  const keep = keepToken ? hashToken(keepToken) : "";
  return getDb().prepare("DELETE FROM customer_sessions WHERE customer_id = ? AND token_hash <> ?").run(customerId, keep).changes;
}

/* ---------- Login ---------- */

export type CustomerLoginResult =
  | { ok: true; customer: Customer; token: string; remember: boolean; maxAgeMs: number }
  | { ok: false; reason: "invalid" | "blocked" | "unverified"; retryAfterSeconds: number };

function loginKeys(email: string, ip: string) {
  const user = email.slice(0, 254);
  return { pair: `clogin:pair:${user}|${ip}`, user: `clogin:user:${user}`, ip: `clogin:ip:${ip}` };
}

export async function loginCustomer(input: unknown, ip: string, now = Date.now()): Promise<CustomerLoginResult> {
  const parsed = loginSchema.safeParse(input);
  // Formato inválido recebe a mesma resposta de senha errada (sem pista).
  if (!parsed.success) return { ok: false, reason: "invalid", retryAfterSeconds: 0 };
  const { email, password, remember } = parsed.data;
  const keys = loginKeys(email, ip);

  // Espera por conta+IP (firme), por conta somando IPs (folgada e curta) e por IP.
  const wait = blockedSeconds([keys.pair, keys.user, keys.ip], now);
  if (wait > 0) return { ok: false, reason: "blocked", retryAfterSeconds: wait };

  const found = findByEmail(email);
  const valid = await verifyPasswordAsync(password, found?.password_hash ?? (await fakeHash()));
  if (!found || !valid) {
    registerFailure(keys.pair, PAIR_POLICY, now);
    registerFailure(keys.user, ACCOUNT_POLICY, now);
    registerFailure(keys.ip, IP_POLICY, now);
    return { ok: false, reason: "invalid", retryAfterSeconds: 0 };
  }

  clearLimit(keys.pair);
  clearLimit(keys.user);

  if (!found.email_verified_at) {
    // Só quem sabe a senha vê este aviso. Reenvia o link (com limite por e-mail).
    if (mayEmail("verify", email, ip, now)) queueEmail(verifyEmailMessage(email, issueToken(found.id, "verify", VERIFY_TOKEN_MS, now)));
    return { ok: false, reason: "unverified", retryAfterSeconds: 0 };
  }

  if (needsRehash(found.password_hash)) {
    getDb().prepare("UPDATE customers SET password_hash = ?, updated_at = ? WHERE id = ?").run(await hashPasswordAsync(password), now, found.id);
  }
  const token = createCustomerSession(found.id, remember, now);
  return { ok: true, customer: toCustomer(found), token, remember, maxAgeMs: sessionRules(remember).absoluteMs };
}

/* ---------- Trocar a senha (logado) ---------- */

export type ChangePasswordResult = "ok" | "wrong" | "blocked" | { invalid: string };

export async function changeCustomerPassword(
  customerId: string,
  currentPassword: string,
  newPassword: string,
  keepToken: string | undefined,
  now = Date.now(),
): Promise<ChangePasswordResult> {
  const next = passwordSchema.safeParse(newPassword);
  if (!next.success) return { invalid: next.error.issues[0]?.message ?? "Senha inválida." };
  const key = `cpw:customer:${customerId}`;
  if (blockedSeconds([key], now) > 0) return "blocked";
  const found = findById(customerId);
  const valid = await verifyPasswordAsync(currentPassword, found?.password_hash ?? (await fakeHash()));
  if (!found || !valid) {
    registerFailure(key, PASSWORD_CHANGE_POLICY, now);
    return "wrong";
  }
  if (newPassword === currentPassword) return { invalid: "A nova senha precisa ser diferente da atual." };
  clearLimit(key);
  const hash = await hashPasswordAsync(newPassword);
  getDb().prepare("UPDATE customers SET password_hash = ?, updated_at = ? WHERE id = ?").run(hash, now, customerId);
  revokeOtherCustomerSessions(customerId, keepToken);
  return "ok";
}

/* ---------- Recuperar a senha ---------- */

/** Pede o link de nova senha. A resposta ao visitante é sempre a mesma; o trabalho roda depois dela. */
export function requestPasswordReset(rawEmail: string, ip: string, now = Date.now()): Promise<void> {
  if (!withinWindowLimit(`reset:ip:${ip}`, RESET_PER_IP.max, RESET_PER_IP.windowMs, now)) return Promise.resolve();
  const email = normalizeEmail(rawEmail);
  if (email.length > 254) return Promise.resolve();
  return afterResponse(() => {
    const row = findByEmail(email);
    if (!row || !mayEmail("reset", email, ip, now)) return;
    queueEmail(resetPasswordMessage(email, issueToken(row.id, "reset", RESET_TOKEN_MS, now)));
  });
}

/** Zera as esperas de login da conta (todas as combinações com IP), p. ex. depois de redefinir a senha. */
export function clearLoginLimits(email: string, customerId?: string): void {
  const db = getDb();
  const prefix = `clogin:pair:${email.slice(0, 254)}|`;
  db.prepare("DELETE FROM rate_limits WHERE key = ? OR substr(key, 1, ?) = ?").run(`clogin:user:${email.slice(0, 254)}`, prefix.length, prefix);
  if (customerId) db.prepare("DELETE FROM rate_limits WHERE key IN (?, ?)").run(`cpw:customer:${customerId}`, `cverify:customer:${customerId}`);
}

export type ResetResult = "ok" | "invalid_token" | { invalid: string };

/** Define a nova senha com o link. Token de uso único; encerra TODAS as sessões do cliente. */
export async function completePasswordReset(token: string, newPassword: string, now = Date.now()): Promise<ResetResult> {
  const next = passwordSchema.safeParse(newPassword);
  if (!next.success) return { invalid: next.error.issues[0]?.message ?? "Senha inválida." };
  if (!TOKEN_FORMAT.test(token)) return "invalid_token";
  const hash = await hashPasswordAsync(newPassword);
  const db = getDb();
  const result = db.transaction(() => {
    const customerId = consumeToken(token, "reset", now);
    if (!customerId) return "invalid_token" as const;
    // Receber o link prova que a pessoa controla o e-mail: a conta fica confirmada.
    db.prepare("UPDATE customers SET password_hash = ?, email_verified_at = COALESCE(email_verified_at, ?), updated_at = ? WHERE id = ?").run(hash, now, now, customerId);
    db.prepare("DELETE FROM customer_sessions WHERE customer_id = ?").run(customerId);
    db.prepare("UPDATE customer_tokens SET used_at = ? WHERE customer_id = ? AND purpose = 'reset' AND used_at IS NULL").run(now, customerId);
    return { customerId };
  })();
  if (result === "invalid_token") return result;
  // A pessoa provou ter o e-mail: esperas de login acumuladas por terceiros deixam de valer.
  const owner = findById(result.customerId);
  if (owner) clearLoginLimits(owner.email, owner.id);
  return "ok";
}

export interface CustomerProfile extends Customer {
  createdAt: number;
  consents: Array<{ kind: "terms" | "privacy"; version: string; acceptedAt: number }>;
}

/** Perfil para a tela "Minha conta": nunca inclui hash de senha. Mostra o aceite mais recente de cada tipo. */
export function customerProfile(customerId: string): CustomerProfile | null {
  const db = getDb();
  const row = db.prepare("SELECT id, email, name, phone, password_hash, email_verified_at, created_at FROM customers WHERE id = ?").get(customerId) as
    | (CustomerRow & { created_at: number })
    | undefined;
  if (!row) return null;
  const consents = db
    .prepare(
      `SELECT kind, version, MAX(accepted_at) AS accepted_at FROM customer_consents
        WHERE customer_id = ? GROUP BY kind ORDER BY kind`,
    )
    .all(customerId) as Array<{ kind: "terms" | "privacy"; version: string; accepted_at: number }>;
  return {
    ...toCustomer(row),
    createdAt: row.created_at,
    consents: consents.map((c) => ({ kind: c.kind, version: c.version, acceptedAt: c.accepted_at })),
  };
}
