import type { NextRequest } from "next/server";
import { setDefaultAddress } from "@/lib/customer-addresses";
import { json, mutation, notFound } from "@/lib/customer-http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return mutation(
    request,
    ({ customer }) => {
      const address = setDefaultAddress(customer!.id, id);
      return address ? json({ ok: true, address }) : notFound();
    },
    { auth: true, noBody: true },
  );
}
