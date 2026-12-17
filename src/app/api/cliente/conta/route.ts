import type { NextRequest } from "next/server";
import { customerProfile } from "@/lib/customer-auth";
import { json, readOnly } from "@/lib/customer-http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET(request: NextRequest) {
  return readOnly(request, (customer) => json({ ok: true, profile: customerProfile(customer.id) }));
}
