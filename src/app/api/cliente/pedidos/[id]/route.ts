import type { NextRequest } from "next/server";
import { getCustomerOrder } from "@/lib/customer-orders";
import { json, notFound, readOnly } from "@/lib/customer-http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return readOnly(request, (customer) => {
    const order = getCustomerOrder(customer.id, id);
    return order ? json({ ok: true, order }) : notFound();
  });
}
