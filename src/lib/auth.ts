import "server-only";

import { randomUUID } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import {
  createAdminSession,
  DEVICE_MAX_AGE_MS,
  issueDeviceToken,
  revokeAdminSession,
  revokeOtherAdminSessions,
  SESSION_MAX_AGE_MS,
  validateAdminSession,
  verifyDeviceToken,
  type DeviceContext,
} from "@/lib/admin-security";
import { cookieName as nameFor, cookieOptions, DEVICE_COOKIE, expiredCookieOptions, SESSION_COOKIE } from "@/lib/cookie-options";
import { countAdminUsers, insertAdminUser, type AdminUser } from "@/lib/db";
import { hashPassword } from "@/lib/password";

const LEGACY_COOKIE = SESSION_COOKIE;

// A loja pode rodar em HTTP puro na VPS. Ligue COOKIE_SECURE=1 quando houver HTTPS.
function cookieSecure(): boolean {
  return process.env.COOKIE_SECURE === "1";
}

// O prefixo __Host- exige Secure, então só vale quando o cookie é seguro.
function cookieName(): string {
  return nameFor(SESSION_COOKIE, cookieSecure());
}

function deviceCookieName(): string {
  return nameFor(DEVICE_COOKIE, cookieSecure());
}

function adminUsername(): string {
  return (process.env.ADMIN_USERNAME || "nardo").trim().toLowerCase();
}

function adminName(): string {
  return process.env.ADMIN_NAME?.trim() || "Nardo e Vera";
}

function bootstrapPassword(): string {
  return process.env.ADMIN_PASSWORD || (process.env.NODE_ENV === "production" ? "" : "nardo2026");
}

function sessionSecret(): string {
  return process.env.ADMIN_SECRET || (process.env.NODE_ENV === "production" ? "" : "dev-secret-nardo");
}

export function adminConfigured(): boolean {
  return Boolean(sessionSecret() && (countAdminUsers() > 0 || bootstrapPassword()));
}

/**
 * Cria o primeiro usuário a partir das variáveis de ambiente quando o banco ainda não tem nenhum.
 * Depois disso, a senha só muda pelo painel (Minha conta).
 */
export function ensureAdminUser(): void {
  if (countAdminUsers() > 0) return;
  const password = bootstrapPassword();
  if (!password) return;
  try {
    insertAdminUser({
      id: `usr-${randomUUID()}`,
      username: adminUsername(),
      name: adminName(),
      passwordHash: hashPassword(password),
      createdAt: new Date().toISOString(),
    });
  } catch {
    // Outra requisição criou o usuário ao mesmo tempo: seguir para o login normalmente.
  }
}

/** Cookie de dispositivo conhecido (assinado) e o segredo para conferi-lo. */
export async function deviceContext(): Promise<DeviceContext> {
  return { token: (await cookies()).get(deviceCookieName())?.value, secret: sessionSecret() };
}

export async function createSession(userId: string) {
  const token = createAdminSession(userId);
  const jar = await cookies();
  jar.delete(LEGACY_COOKIE);
  jar.set(cookieName(), token, cookieOptions(cookieSecure(), SESSION_MAX_AGE_MS / 1000));

  // Marca este navegador como conhecido por 90 dias. Mantém o cookie atual se ainda for válido.
  const secret = sessionSecret();
  if (secret && !verifyDeviceToken(jar.get(deviceCookieName())?.value, userId, secret)) {
    jar.set(deviceCookieName(), issueDeviceToken(userId, secret), cookieOptions(cookieSecure(), DEVICE_MAX_AGE_MS / 1000));
  }
}

export async function destroySession() {
  const jar = await cookies();
  revokeAdminSession(jar.get(cookieName())?.value);
  // Cookie __Host- só some se o apagamento repetir Secure e Path=/.
  jar.set(cookieName(), "", expiredCookieOptions(cookieSecure()));
  jar.delete(LEGACY_COOKIE);
}

/** Depois de trocar a senha: encerra as outras sessões e mantém só a atual. */
export async function revokeOtherSessions(userId: string) {
  revokeOtherAdminSessions(userId, (await cookies()).get(cookieName())?.value);
}

export async function currentAdmin(): Promise<AdminUser | null> {
  return validateAdminSession((await cookies()).get(cookieName())?.value);
}

export async function isAdmin(): Promise<boolean> {
  return Boolean(await currentAdmin());
}

export async function requireAdmin(): Promise<AdminUser> {
  const user = await currentAdmin();
  if (!user) redirect("/admin/login");
  return user;
}

export async function requireAdminAction(): Promise<AdminUser> {
  const user = await currentAdmin();
  if (!user) throw new Error("Sessão expirada. Entre novamente no painel.");
  return user;
}
