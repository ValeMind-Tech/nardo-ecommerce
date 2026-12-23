import type { NextRequest } from "next/server";
import { resendSignupCode } from "@/lib/customer-auth";
import { json, mutation, signupBrowserOf } from "@/lib/customer-http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function POST(request: NextRequest) {
  return mutation(request, ({ ip }) => {
    resendSignupCode(signupBrowserOf(request), ip);
    return json({ ok: true });
  });
}
