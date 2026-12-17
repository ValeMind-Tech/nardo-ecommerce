import type { NextRequest } from "next/server";
import { revokeOtherCustomerSessions } from "@/lib/customer-auth";
import { json, mutation } from "@/lib/customer-http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function POST(request: NextRequest) {
  return mutation(
    request,
    ({ customer, token }) => json({ ok: true, revoked: revokeOtherCustomerSessions(customer!.id, token) }),
    { auth: true },
  );
}
