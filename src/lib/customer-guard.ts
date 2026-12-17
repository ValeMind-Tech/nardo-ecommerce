import { siteUrl } from "./customer-emails.ts";

type HeaderReader = { get(name: string): string | null };

/** A área do cliente só responde quando CUSTOMER_AREA_ENABLED=1. Sem isso, tudo devolve 404. */
export function customerAreaEnabled(env: Record<string, string | undefined> = process.env): boolean {
  return env.CUSTOMER_AREA_ENABLED === "1";
}

export function allowedOrigin(): string | null {
  try {
    return new URL(siteUrl()).origin;
  } catch {
    return null;
  }
}

export type Rejection = { status: number; error: string };

/**
 * Confere uma requisição que muda estado: precisa vir do próprio site (Origin) e em JSON.
 * Formulários de outros sites não conseguem enviar JSON nem o Origin certo.
 */
export function checkMutation(headers: HeaderReader, env: Record<string, string | undefined> = process.env): Rejection | null {
  if (!customerAreaEnabled(env)) return { status: 404, error: "Não encontrado." };
  const origin = headers.get("origin");
  const allowed = allowedOrigin();
  if (!origin || !allowed || origin !== allowed) return { status: 403, error: "Requisição não permitida." };
  if (!/^application\/json\b/i.test(headers.get("content-type") ?? "")) return { status: 415, error: "Formato não suportado." };
  return null;
}

export const MAX_BODY_BYTES = 16 * 1024;

/** Lê o corpo JSON com limite de tamanho. Devolve undefined se for grande demais ou inválido. */
export async function readJsonBody(request: { text(): Promise<string>; headers: HeaderReader }): Promise<unknown | undefined> {
  const declared = Number(request.headers.get("content-length") ?? 0);
  if (declared > MAX_BODY_BYTES) return undefined;
  try {
    const text = await request.text();
    if (text.length > MAX_BODY_BYTES) return undefined;
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}
