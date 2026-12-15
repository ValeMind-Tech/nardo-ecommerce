import "server-only";

import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import {
  countAdminUsers,
  findAdminUser,
  findAdminUserById,
  insertAdminUser,
  type AdminUser,
} from "@/lib/db";
import { hashPassword, verifyPassword } from "@/lib/password";

const COOKIE = "nv_admin_session";
const MAX_AGE = 60 * 60 * 24 * 7;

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

export function checkCredentials(username: string, password: string): AdminUser | null {
  const found = findAdminUser(username.trim().toLowerCase());
  if (!found || !verifyPassword(password, found.passwordHash)) return null;
  return { id: found.id, username: found.username, name: found.name, createdAt: found.createdAt };
}

function sign(payload: string): string {
  return createHmac("sha256", sessionSecret()).update(payload).digest("hex");
}

function safeEqual(value: string, expected: string): boolean {
  if (value.length !== expected.length) return false;
  return timingSafeEqual(Buffer.from(value), Buffer.from(expected));
}

export async function createSession(userId: string) {
  const expiry = Date.now() + MAX_AGE * 1000;
  const payload = `${userId}.${expiry}`;
  (await cookies()).set(COOKIE, `${payload}.${sign(payload)}`, {
    httpOnly: true,
    sameSite: "lax",
    // A loja pode rodar em HTTP puro na VPS. Ligue COOKIE_SECURE=1 quando houver HTTPS.
    secure: process.env.COOKIE_SECURE === "1",
    path: "/",
    maxAge: MAX_AGE,
  });
}

export async function destroySession() {
  (await cookies()).delete(COOKIE);
}

export async function currentAdmin(): Promise<AdminUser | null> {
  const value = (await cookies()).get(COOKIE)?.value;
  if (!value) return null;

  const parts = value.split(".");
  if (parts.length < 3) return null;

  const signature = parts.pop() as string;
  const rawExpiry = parts.pop() as string;
  const userId = parts.join(".");
  const expiry = Number(rawExpiry);

  if (!userId || !Number.isFinite(expiry) || expiry < Date.now()) return null;
  if (!safeEqual(signature, sign(`${userId}.${rawExpiry}`))) return null;

  return findAdminUserById(userId);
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
