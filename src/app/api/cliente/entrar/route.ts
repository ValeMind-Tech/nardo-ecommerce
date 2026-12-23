import type { NextRequest } from "next/server";
import { loginCustomer } from "@/lib/customer-auth";
import { deviceTokenOf, json, mutation, setCustomerCookie, setCustomerDeviceCookie, setSignupBrowser, signupBrowserOf } from "@/lib/customer-http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function POST(request: NextRequest) {
  return mutation(request, async ({ body, ip }) => {
    const result = await loginCustomer(body, ip, Date.now(), deviceTokenOf(request), signupBrowserOf(request));
    if (result.ok) {
      const response = json({ ok: true, customer: result.customer });
      setCustomerCookie(response, result.token, result.remember, result.maxAgeMs);
      if (result.deviceToken) setCustomerDeviceCookie(response, result.deviceToken);
      return response;
    }
    if (result.reason === "blocked") {
      return json({ ok: false, error: "Muitas tentativas. Aguarde um pouco e tente de novo." }, 429, {
        "Retry-After": String(Math.max(1, result.retryAfterSeconds)),
      });
    }
    if (result.reason === "unverified") {
      return setSignupBrowser(json({ ok: false, code: "unverified", error: "Confirme seu e-mail para entrar." }, 403), result.browserToken);
    }
    return json({ ok: false, error: "E-mail ou senha incorretos." }, 401);
  });
}
