import type { NextRequest } from "next/server";
import { changeCustomerPassword } from "@/lib/customer-auth";
import { json, mutation } from "@/lib/customer-http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function POST(request: NextRequest) {
  return mutation(
    request,
    async ({ body, customer, token }) => {
      const { currentPassword, newPassword } = body as { currentPassword?: unknown; newPassword?: unknown };
      if (typeof currentPassword !== "string" || typeof newPassword !== "string") return json({ ok: false, error: "Dados inválidos." }, 400);
      const result = await changeCustomerPassword(customer!.id, currentPassword, newPassword, token);
      if (result === "ok") return json({ ok: true, message: "Senha alterada. Os outros aparelhos foram desconectados." });
      if (result === "wrong") return json({ ok: false, error: "A senha atual não confere." }, 400);
      if (result === "blocked") return json({ ok: false, error: "Muitas tentativas. Aguarde um pouco e tente de novo." }, 429);
      return json({ ok: false, error: result.invalid }, 400);
    },
    { auth: true },
  );
}
