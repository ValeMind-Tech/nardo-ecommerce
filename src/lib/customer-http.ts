import "server-only";

import { NextResponse, type NextRequest } from "next/server";
import { CUSTOMER_DEVICE_MAX_AGE_MS, SIGNUP_BROWSER_MS, validateCustomerSession, type Customer } from "@/lib/customer-auth";
import { checkMutation, customerAreaEnabled, readJsonBody } from "@/lib/customer-guard";
import { clientIp } from "@/lib/client-ip";
import { cookieName, customerCookieOptions, CUSTOMER_COOKIE, CUSTOMER_DEVICE_COOKIE, CUSTOMER_SIGNUP_COOKIE, expiredCookieOptions } from "@/lib/cookie-options";

const secure = () => process.env.COOKIE_SECURE === "1";
export const customerCookieName = () => cookieName(CUSTOMER_COOKIE, secure());
export const customerDeviceCookieName = () => cookieName(CUSTOMER_DEVICE_COOKIE, secure());
const signupCookieName = () => cookieName(CUSTOMER_SIGNUP_COOKIE, secure());

export function signupBrowserOf(request: NextRequest): string | undefined {
  return request.cookies.get(signupCookieName())?.value;
}

export function setSignupBrowser(response: NextResponse, token: string): NextResponse {
  response.cookies.set(signupCookieName(), token, customerCookieOptions(secure(), SIGNUP_BROWSER_MS / 1000));
  return response;
}

export function clearSignupBrowser(response: NextResponse): NextResponse {
  response.cookies.set(signupCookieName(), "", expiredCookieOptions(secure()));
  return response;
}

export function json(body: unknown, status = 200, headers: Record<string, string> = {}): NextResponse {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "no-store", ...headers } });
}

export function setCustomerCookie(response: NextResponse, token: string, remember: boolean, maxAgeMs: number): void {
  response.cookies.set(customerCookieName(), token, customerCookieOptions(secure(), remember ? Math.floor(maxAgeMs / 1000) : undefined));
}

export function setCustomerDeviceCookie(response: NextResponse, token: string): void {
  response.cookies.set(customerDeviceCookieName(), token, customerCookieOptions(secure(), Math.floor(CUSTOMER_DEVICE_MAX_AGE_MS / 1000)));
}

export function deviceTokenOf(request: NextRequest): string | undefined {
  return request.cookies.get(customerDeviceCookieName())?.value;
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
  options: { auth?: boolean; noBody?: boolean } = {},
): Promise<NextResponse> {
  const rejected = checkMutation(request.headers);
  if (rejected) return json({ ok: false, error: rejected.error }, rejected.status);
  // noBody: ações como excluir ou marcar padrão. Origin e Content-Type continuam exigidos acima.
  const body = options.noBody ? {} : await readJsonBody(request);
  if (body === undefined || body === null || typeof body !== "object") return json({ ok: false, error: "Dados inválidos." }, 400);
  const customer = customerOf(request);
  if (options.auth && !customer) return json({ ok: false, error: "Entre na sua conta para continuar." }, 401);
  return handler({ body, ip: clientIp(request.headers), token: sessionTokenOf(request), customer });
}

export function areaDisabledResponse(): NextResponse | null {
  return customerAreaEnabled() ? null : json({ ok: false, error: "Não encontrado." }, 404);
}

/** Rota GET que exige cliente logado. Área desligada = 404; sem sessão = 401. */
export function readOnly(request: NextRequest, handler: (customer: Customer) => NextResponse): NextResponse {
  const disabled = areaDisabledResponse();
  if (disabled) return disabled;
  const customer = customerOf(request);
  if (!customer) return json({ ok: false, error: "Entre na sua conta para continuar." }, 401);
  return handler(customer);
}

export const notFound = () => json({ ok: false, error: "Não encontrado." }, 404);
