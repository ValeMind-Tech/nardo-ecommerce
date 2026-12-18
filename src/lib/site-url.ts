import { SITE_URL_ENV } from "./payments/config";

function cleanOrigin(value: string): string {
  return value.trim().replace(/\/+$/, "");
}

function originFromHeaders(get: (name: string) => string | null | undefined): string {
  const envUrl = process.env[SITE_URL_ENV];
  if (envUrl && envUrl.trim()) return cleanOrigin(envUrl);

  const host = get("x-forwarded-host")?.split(",")[0]?.trim() || get("host")?.trim() || "localhost:3000";
  const forwardedProto = get("x-forwarded-proto")?.split(",")[0]?.trim();
  const isLocal = host.startsWith("localhost") || host.startsWith("127.");
  const proto = forwardedProto || (isLocal ? "http" : "https");
  return `${proto}://${host}`;
}

/** Endereço público do site em uma rota de API (para URLs de retorno e webhook do Mercado Pago). */
export function siteUrlFromRequest(request: Request): string {
  return originFromHeaders((name) => request.headers.get(name));
}

/** Endereço público do site em Server Components (usa os cabeçalhos do proxy). */
export async function siteUrlFromHeaders(): Promise<string> {
  const { headers } = await import("next/headers");
  const list = await headers();
  return originFromHeaders((name) => list.get(name));
}
