import type { NextRequest } from "next/server";
import { registerCustomer } from "@/lib/customer-auth";
import { json, mutation, setSignupBrowser, signupBrowserOf } from "@/lib/customer-http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function POST(request: NextRequest) {
  return mutation(request, async ({ body, ip }) => {
    const result = await registerCustomer(body, ip, Date.now(), signupBrowserOf(request));
    if (result.ok) {
      // Mesma resposta para e-mail novo ou já cadastrado.
      return setSignupBrowser(json({ ok: true }), result.browserToken);
    }
    if (result.kind === "limited") return json({ ok: false, error: "Muitas tentativas. Aguarde um pouco e tente de novo." }, 429);
    return json({ ok: false, errors: result.errors }, 400);
  });
}
