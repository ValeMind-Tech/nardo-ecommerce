import "server-only";

import { NextResponse, type NextRequest } from "next/server";
import { validateCustomerSession, type Customer } from "@/lib/customer-auth";
import { checkMutation, customerAreaEnabled, readJsonBody } from "@/lib/customer-guard";
import { clientIp } from "@/lib/client-ip";
import { cookieName, customerCookieOptions, CUSTOMER_COOKIE, expiredCookieOptions } from "@/lib/cookie-options";

const secure = () => process.env.COOKIE_SECURE === "1";
export const customerCookieName = () => cookieName(CUSTOMER_COOKIE, secure());

export function json(body: unknown, status = 200, headers: Record<string, string> = {}): NextResponse {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "no-store", ...headers } });
}

export function setCustomerCookie(response: NextResponse, token: string, remember: boolean, maxAgeMs: number): void {
  response.cookies.set(customerCookieName(), token, customerCookieOptions(secure(), remember ? Math.floor(maxAgeMs / 1000) : undefined));
}

export function clearCustomerCookie(response: NextResponse): void {
  response.cookies.set(customerCookieName(), "", expiredCookieOptions(secure()));
}

export function sessionTokenOf(request: NextRequest): string | undefined {
  return request.cookies.get(customerCookieName())?.value;
}

export function customerOf(request: NextRequest): Customer | null {
  return validateCustomerSession(sessionTokenOf(request));
}

interface Context {
  body: unknown;
  ip: string;
  token: string | undefined;
  customer: Customer | null;
}

/** Envolve uma rota POST: área ligada, Origin e JSON conferidos, corpo limitado, sessão exigida se pedido. */
export async function mutation(
  request: NextRequest,
  handler: (context: Context) => Promise<NextResponse> | NextResponse,
  options: { auth?: boolean } = {},
): Promise<NextResponse> {
  const rejected = checkMutation(request.headers);
  if (rejected) return json({ ok: false, error: rejected.error }, rejected.status);
  const body = await readJsonBody(request);
  if (body === undefined || body === null || typeof body !== "object") return json({ ok: false, error: "Dados inválidos." }, 400);
  const customer = customerOf(request);
  if (options.auth && !customer) return json({ ok: false, error: "Entre na sua conta para continuar." }, 401);
  return handler({ body, ip: clientIp(request.headers), token: sessionTokenOf(request), customer });
}

export function areaDisabledResponse(): NextResponse | null {
  return customerAreaEnabled() ? null : json({ ok: false, error: "Não encontrado." }, 404);
}
