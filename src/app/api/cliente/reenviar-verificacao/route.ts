import type { NextRequest } from "next/server";
import { resendVerification } from "@/lib/customer-auth";
import { json, mutation } from "@/lib/customer-http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function POST(request: NextRequest) {
  return mutation(request, ({ body, ip }) => {
    const { email } = body as { email?: unknown };
    if (typeof email === "string") void resendVerification(email, ip);
    return json({ ok: true, message: "Se houver uma conta aguardando confirmação, enviaremos um novo link." });
  });
}
