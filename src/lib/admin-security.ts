import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { getDb, findAdminUser, findAdminUserById, type AdminUser } from "./db.ts";
import { hashPassword, verifyPassword } from "./password.ts";

/* ---------- Limite de tentativas (persistente no SQLite) ---------- */

/**
 * Atraso crescente, nunca bloqueio rígido: depois de algumas falhas livres, cada falha
 * seguinte exige esperar mais (dobrando) até um teto. Assim um robô que erra a senha de
 * propósito atrasa o administrador no máximo pelo teto, e não o tranca para sempre.
 * Tentativas feitas durante a espera são recusadas sem conferir a senha e sem aumentar a espera.
 */
export interface BackoffPolicy {
  free: number; // falhas sem atraso
  baseMs: number; // atraso da primeira falha depois das livres
  capMs: number; // teto do atraso
  forgetMs: number; // sem falhas por esse tempo, a contagem recomeça
}

const SECOND = 1000;
const MINUTE = 60 * SECOND;

// Usuário + IP: a defesa principal quando o IP do visitante é confiável.
export const PAIR_POLICY: BackoffPolicy = { free: 4, baseMs: 10 * SECOND, capMs: 15 * MINUTE, forgetMs: 60 * MINUTE };
// Só usuário: vale mesmo se todos os visitantes parecerem ter o mesmo IP. Teto curto.
export const USER_POLICY: BackoffPolicy = { free: 6, baseMs: 5 * SECOND, capMs: 2 * MINUTE, forgetMs: 60 * MINUTE };
// Só IP: teto generoso contra abuso em massa, não a defesa principal.
export const IP_POLICY: BackoffPolicy = { free: 50, baseMs: 2 * SECOND, capMs: 60 * SECOND, forgetMs: 15 * MINUTE };
// Senha atual na tela Minha conta (já exige sessão).
// Dispositivo conhecido do administrador: cota própria, não afetada por quem erra a senha de fora.
export const DEVICE_POLICY: BackoffPolicy = { free: 5, baseMs: 10 * SECOND, capMs: 5 * MINUTE, forgetMs: 60 * MINUTE };
export const PASSWORD_CHANGE_POLICY: BackoffPolicy = { free: 5, baseMs: 10 * SECOND, capMs: 5 * MINUTE, forgetMs: 60 * MINUTE };

type LimitRow = { count: number; window_start: number; blocked_until: number; updated_at: number };

function readLimit(key: string): LimitRow | undefined {
  return getDb().prepare("SELECT count, window_start, blocked_until, updated_at FROM rate_limits WHERE key = ?").get(key) as
    | LimitRow
    | undefined;
}

/** Atraso em ms depois da falha de número `count`. */
export function backoffDelayMs(count: number, policy: BackoffPolicy): number {
  if (count <= policy.free) return 0;
  const steps = Math.min(count - policy.free - 1, 30);
  return Math.min(policy.capMs, policy.baseMs * 2 ** steps);
}

/** Segundos que faltam para a espera acabar (0 = liberado). */
export function blockedSeconds(keys: string[], now = Date.now()): number {
  let remaining = 0;
  for (const key of keys) {
    const row = readLimit(key);
    if (row && row.blocked_until > now) remaining = Math.max(remaining, Math.ceil((row.blocked_until - now) / 1000));
  }
  return remaining;
}

let callsSincePurge = 0;
const PURGE_EVERY = 100;

/** Limpeza barata: a cada 100 chamadas apaga os limites antigos. */
function maybePurge(now: number): void {
  callsSincePurge += 1;
  if (callsSincePurge < PURGE_EVERY) return;
  callsSincePurge = 0;
  purgeRateLimits(now);
}

/** Registra uma falha e define até quando a próxima tentativa fica em espera. */
export function registerFailure(key: string, policy: BackoffPolicy, now = Date.now()): void {
  maybePurge(now);
  const db = getDb();
  db.transaction(() => {
    const row = readLimit(key);
    const count = (row && now - row.updated_at <= policy.forgetMs ? row.count : 0) + 1;
    db.prepare(
      `INSERT INTO rate_limits (key, count, window_start, blocked_until, updated_at)
       VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(key) DO UPDATE SET count = excluded.count, blocked_until = excluded.blocked_until, updated_at = excluded.updated_at`,
    ).run(key, count, row?.window_start ?? now, now + backoffDelayMs(count, policy), now);
  })();
}

export function clearLimit(key: string): void {
  getDb().prepare("DELETE FROM rate_limits WHERE key = ?").run(key);
}

/**
 * Limite simples por janela fixa (usado nos pedidos da loja).
 * Devolve true quando a chamada ainda cabe no limite.
 */
export function withinWindowLimit(key: string, max: number, windowMs: number, now = Date.now()): boolean {
  maybePurge(now);
  const db = getDb();
  return db.transaction(() => {
    const row = readLimit(key);
    let count = row?.count ?? 0;
    let windowStart = row?.window_start ?? now;
    if (now - windowStart >= windowMs) {
      count = 0;
      windowStart = now;
    }
    count += 1;
    db.prepare(
      `INSERT INTO rate_limits (key, count, window_start, blocked_until, updated_at)
       VALUES (?, ?, ?, 0, ?)
       ON CONFLICT(key) DO UPDATE SET count = excluded.count, window_start = excluded.window_start, updated_at = excluded.updated_at`,
    ).run(key, count, windowStart, now);
    return count <= max;
  })();
}

/** Remove limites antigos para a tabela não crescer sem fim. */
export function purgeRateLimits(now = Date.now()): void {
  getDb()
    .prepare("DELETE FROM rate_limits WHERE blocked_until < ? AND updated_at < ?")
    .run(now, now - 2 * 60 * MINUTE);
}

/* ---------- Login ---------- */

let dummyHash: string | undefined;

/** Hash fictício: garante o mesmo custo de verificação quando o usuário não existe. */
function fakeHash(): string {
  dummyHash ??= hashPassword(randomBytes(12).toString("hex"));
  return dummyHash;
}

function loginKeys(username: string, ip: string) {
  const user = username.slice(0, 64);
  return { pair: `login:pair:${user}|${ip}`, user: `login:user:${user}`, ip: `login:ip:${ip}` };
}

/* ---------- Cookie de dispositivo conhecido ---------- */

export const DEVICE_MAX_AGE_MS = 90 * 24 * 60 * 60 * 1000;

function deviceSignature(payload: string, secret: string): Buffer {
  return createHmac("sha256", secret).update(`nv-device:${payload}`).digest();
}

/** Valor do cookie: usuário.nonce.expira.assinatura. Só ids opacos, nenhum dado pessoal. */
export function issueDeviceToken(userId: string, secret: string, now = Date.now()): string {
  const payload = `${userId}.${randomBytes(16).toString("base64url")}.${now + DEVICE_MAX_AGE_MS}`;
  return `${payload}.${deviceSignature(payload, secret).toString("base64url")}`;
}

/** Devolve o identificador do dispositivo se o cookie é autêntico, não venceu e é deste usuário. */
export function verifyDeviceToken(token: string | undefined, userId: string, secret: string, now = Date.now()): string | null {
  if (!token || !secret || token.length > 300) return null;
  const parts = token.split(".");
  if (parts.length !== 4) return null;
  const [tokenUser, nonce, rawExpiry, signature] = parts;
  const expiry = Number(rawExpiry);
  if (tokenUser !== userId || !nonce || !Number.isFinite(expiry) || expiry <= now) return null;
  const expected = deviceSignature(`${tokenUser}.${nonce}.${rawExpiry}`, secret);
  const given = Buffer.from(signature, "base64url");
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  return nonce;
}

export interface DeviceContext {
  token?: string;
  secret: string;
}

export type LoginResult = { ok: true; user: AdminUser } | { ok: false; blocked: boolean; retryAfterSeconds: number };

export function authenticate(
  rawUsername: string,
  password: string,
  ip: string,
  now = Date.now(),
  device?: DeviceContext,
): LoginResult {
  const username = rawUsername.trim().toLowerCase();
  const keys = loginKeys(username, ip);
  const found = findAdminUser(username);
  const deviceId = found && device ? verifyDeviceToken(device.token, found.id, device.secret, now) : null;
  const deviceKey = deviceId ? `login:device:${deviceId}` : null;

  // Em espera: recusa sem conferir a senha. A resposta é a mesma para qualquer usuário.
  // Dispositivo conhecido só respeita a própria cota, não a espera compartilhada por usuário/IP.
  const wait = deviceKey ? blockedSeconds([deviceKey], now) : blockedSeconds([keys.pair, keys.user, keys.ip], now);
  if (wait > 0) return { ok: false, blocked: true, retryAfterSeconds: wait };

  // Usuário inexistente gasta o mesmo tempo de verificação, com um hash fictício.
  const valid = verifyPassword(password, found?.passwordHash ?? fakeHash());
  if (!found || !valid) {
    if (deviceKey) {
      registerFailure(deviceKey, DEVICE_POLICY, now);
    } else {
      registerFailure(keys.pair, PAIR_POLICY, now);
      registerFailure(keys.user, USER_POLICY, now);
      registerFailure(keys.ip, IP_POLICY, now);
    }
    return { ok: false, blocked: false, retryAfterSeconds: 0 };
  }

  clearLimit(keys.pair);
  clearLimit(keys.user);
  if (deviceKey) clearLimit(deviceKey);
  return { ok: true, user: { id: found.id, username: found.username, name: found.name, createdAt: found.createdAt } };
}

/** Confere a senha atual ao trocar a senha, com limite próprio por usuário. */
export function checkCurrentPassword(userId: string, password: string, now = Date.now()): "ok" | "wrong" | "blocked" {
  const key = `pwchange:user:${userId}`;
  if (blockedSeconds([key], now) > 0) return "blocked";
  const found = findAdminUserById(userId);
  const stored = found ? findAdminUser(found.username) : null;
  const valid = verifyPassword(password, stored?.passwordHash ?? fakeHash());
  if (!stored || !valid) {
    registerFailure(key, PASSWORD_CHANGE_POLICY, now);
    return "wrong";
  }
  clearLimit(key);
  return "ok";
}

/* ---------- Sessões no servidor ---------- */

export const SESSION_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;
export const SESSION_IDLE_MS = 24 * 60 * 60 * 1000;
const TOUCH_INTERVAL_MS = 60 * 1000;
const TOKEN_FORMAT = /^[A-Za-z0-9_-]{43}$/;

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/** Cria a sessão e devolve o token, que só existe no cookie. No banco fica apenas o hash. */
export function createAdminSession(userId: string, now = Date.now()): string {
  const token = randomBytes(32).toString("base64url");
  const db = getDb();
  db.prepare("INSERT INTO admin_sessions (token_hash, user_id, created_at, expires_at, last_used_at) VALUES (?, ?, ?, ?, ?)").run(
    hashToken(token),
    userId,
    now,
    now + SESSION_MAX_AGE_MS,
    now,
  );
  purgeExpiredSessions(now);
  purgeRateLimits(now);
  return token;
}

export function purgeExpiredSessions(now = Date.now()): void {
  getDb().prepare("DELETE FROM admin_sessions WHERE expires_at <= ? OR last_used_at <= ?").run(now, now - SESSION_IDLE_MS);
}

/** Devolve o administrador dono do token, ou null se não existe, expirou ou ficou inativo. */
export function validateAdminSession(token: string | undefined, now = Date.now()): AdminUser | null {
  if (!token || !TOKEN_FORMAT.test(token)) return null;
  const db = getDb();
  const tokenHash = hashToken(token);
  const row = db.prepare("SELECT user_id, expires_at, last_used_at FROM admin_sessions WHERE token_hash = ?").get(tokenHash) as
    | { user_id: string; expires_at: number; last_used_at: number }
    | undefined;
  if (!row) return null;
  if (row.expires_at <= now || now - row.last_used_at >= SESSION_IDLE_MS) {
    db.prepare("DELETE FROM admin_sessions WHERE token_hash = ?").run(tokenHash);
    return null;
  }
  const user = findAdminUserById(row.user_id);
  if (!user) return null;
  if (now - row.last_used_at >= TOUCH_INTERVAL_MS) {
    db.prepare("UPDATE admin_sessions SET last_used_at = ? WHERE token_hash = ?").run(now, tokenHash);
  }
  return user;
}

export function revokeAdminSession(token: string | undefined): void {
  if (!token) return;
  getDb().prepare("DELETE FROM admin_sessions WHERE token_hash = ?").run(hashToken(token));
}

/** Apaga todas as sessões do usuário, menos a indicada (a que está trocando a senha). */
export function revokeOtherAdminSessions(userId: string, keepToken: string | undefined): void {
  const keep = keepToken ? hashToken(keepToken) : "";
  getDb().prepare("DELETE FROM admin_sessions WHERE user_id = ? AND token_hash <> ?").run(userId, keep);
}
