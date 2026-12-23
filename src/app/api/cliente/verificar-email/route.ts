import type { NextRequest } from "next/server";
import { confirmSignupCode, verifyEmail } from "@/lib/customer-auth";
import { clearSignupBrowser, json, mutation, signupBrowserOf } from "@/lib/customer-http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function POST(request: NextRequest) {
  return mutation(request, async ({ body, ip }) => {
    const { code, token, password } = body as { code?: unknown; token?: unknown; password?: unknown };
    if (typeof code === "string") {
      const result = confirmSignupCode(signupBrowserOf(request), code, ip);
      if (result === "ok") return clearSignupBrowser(json({ ok: true }));
      if (result === "blocked") return json({ ok: false, error: "Muitas tentativas. Aguarde e tente de novo." }, 429);
      return json({ ok: false, error: "Código inválido ou expirado. Confira os dígitos ou peça outro código." }, 400);
    }
    // Links enviados antes da mudança funcionam até a expiração original.
    if (typeof token !== "string" || typeof password !== "string") return json({ ok: false, error: "Dados inválidos." }, 400);
    const result = await verifyEmail(token, password);
    if (result === "ok") return json({ ok: true, message: "E-mail confirmado. Já pode entrar." });
    if (result === "wrong_password")
      return json({ ok: false, code: "wrong_password", error: "A senha não confere. Se não lembra dela, use \"Esqueci minha senha\"." }, 400);
    if (result === "blocked") return json({ ok: false, error: "Muitas tentativas. Aguarde um pouco e tente de novo." }, 429);
    return json({ ok: false, error: "Link inválido ou expirado. Peça um novo." }, 400);
  });
}
