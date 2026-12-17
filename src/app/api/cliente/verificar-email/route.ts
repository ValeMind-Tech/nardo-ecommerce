import type { NextRequest } from "next/server";
import { verifyEmailToken } from "@/lib/customer-auth";
import { json, mutation } from "@/lib/customer-http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// POST (e não GET): programas de leitura de e-mail abrem links sozinhos e gastariam o link de uso único.
export function POST(request: NextRequest) {
  return mutation(request, ({ body }) => {
    const { token } = body as { token?: unknown };
    if (typeof token === "string" && verifyEmailToken(token)) return json({ ok: true, message: "E-mail confirmado. Já pode entrar." });
    return json({ ok: false, error: "Link inválido ou expirado. Peça um novo." }, 400);
  });
}
