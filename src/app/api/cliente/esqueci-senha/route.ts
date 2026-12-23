import type { NextRequest } from "next/server";
import { requestPasswordReset } from "@/lib/customer-auth";
import { deviceTokenOf, json, mutation } from "@/lib/customer-http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function POST(request: NextRequest) {
  return mutation(request, ({ body, ip }) => {
    const { email } = body as { email?: unknown };
    if (typeof email === "string") void requestPasswordReset(email, ip, Date.now(), deviceTokenOf(request));
    // Sempre a mesma resposta: não revela se o e-mail tem conta.
    return json({ ok: true, message: "Se houver uma conta com este e-mail, enviaremos um link para criar uma nova senha." });
  });
}
