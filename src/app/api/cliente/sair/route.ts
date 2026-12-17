import type { NextRequest } from "next/server";
import { revokeCustomerSession } from "@/lib/customer-auth";
import { clearCustomerCookie, json, mutation } from "@/lib/customer-http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function POST(request: NextRequest) {
  return mutation(request, ({ token }) => {
    revokeCustomerSession(token);
    const response = json({ ok: true });
    clearCustomerCookie(response);
    return response;
  });
}
