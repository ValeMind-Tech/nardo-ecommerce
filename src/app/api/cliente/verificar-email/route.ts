import type { NextRequest } from "next/server";
import { verifyEmail } from "@/lib/customer-auth";
import { json, mutation } from "@/lib/customer-http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// POST (e não GET): programas de leitura de e-mail abrem links sozinhos e gastariam o link de uso único.
// Além do link, a pessoa digita a senha da conta: só quem conhece a senha confirma o e-mail.
export function POST(request: NextRequest) {
  return mutation(request, async ({ body }) => {
    const { token, password } = body as { token?: unknown; password?: unknown };
    if (typeof token !== "string" || typeof password !== "string") return json({ ok: false, error: "Dados inválidos." }, 400);
    const result = await verifyEmail(token, password);
    if (result === "ok") return json({ ok: true, message: "E-mail confirmado. Já pode entrar." });
    if (result === "wrong_password")
      return json({ ok: false, code: "wrong_password", error: "A senha não confere. Se não lembra dela, use \"Esqueci minha senha\"." }, 400);
    if (result === "blocked") return json({ ok: false, error: "Muitas tentativas. Aguarde um pouco e tente de novo." }, 429);
    return json({ ok: false, error: "Link inválido ou expirado. Peça um novo." }, 400);
  });
}
