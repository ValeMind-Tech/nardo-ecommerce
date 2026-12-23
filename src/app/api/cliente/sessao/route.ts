import type { NextRequest } from "next/server";
import { areaDisabledResponse, customerOf, json } from "@/lib/customer-http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET(request: NextRequest) {
  return areaDisabledResponse() ?? json({ ok: true, customer: customerOf(request) });
}
