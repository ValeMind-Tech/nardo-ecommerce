import type { NextRequest } from "next/server";
import { registerCustomer } from "@/lib/customer-auth";
import { json, mutation } from "@/lib/customer-http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function POST(request: NextRequest) {
  return mutation(request, async ({ body, ip }) => {
    const result = await registerCustomer(body, ip);
    if (result.ok) {
      // Mesma resposta para e-mail novo ou já cadastrado.
      return json({ ok: true, message: "Enviamos um e-mail para continuar. Confira a caixa de entrada e o spam." });
    }
    if (result.kind === "limited") return json({ ok: false, error: "Muitas tentativas. Aguarde um pouco e tente de novo." }, 429);
    return json({ ok: false, errors: result.errors }, 400);
  });
}
