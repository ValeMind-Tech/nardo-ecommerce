import type { NextRequest } from "next/server";
import { listCustomerOrders, pageQuerySchema } from "@/lib/customer-orders";
import { json, readOnly } from "@/lib/customer-http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET(request: NextRequest) {
  return readOnly(request, (customer) => {
    const query = pageQuerySchema.safeParse(Object.fromEntries(request.nextUrl.searchParams));
    if (!query.success) return json({ ok: false, error: "Página inválida." }, 400);
    return json({ ok: true, ...listCustomerOrders(customer.id, query.data.page, query.data.pageSize) });
  });
}
