import type { NextRequest } from "next/server";
import { completePasswordReset } from "@/lib/customer-auth";
import { json, mutation } from "@/lib/customer-http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function POST(request: NextRequest) {
  return mutation(request, async ({ body }) => {
    const { token, password } = body as { token?: unknown; password?: unknown };
    if (typeof token !== "string" || typeof password !== "string") return json({ ok: false, error: "Dados inválidos." }, 400);
    const result = await completePasswordReset(token, password);
    if (result === "ok") return json({ ok: true, message: "Senha alterada. Entre com a nova senha." });
    if (result === "invalid_token") return json({ ok: false, error: "Link inválido ou expirado. Peça um novo." }, 400);
    return json({ ok: false, error: result.invalid }, 400);
  });
}
