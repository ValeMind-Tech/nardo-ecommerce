import type { NextRequest } from "next/server";
import { addressSchema, createAddress, listAddresses, MAX_ADDRESSES } from "@/lib/customer-addresses";
import { fieldErrors } from "@/lib/customer-auth";
import { json, mutation, readOnly } from "@/lib/customer-http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET(request: NextRequest) {
  return readOnly(request, (customer) => json({ ok: true, addresses: listAddresses(customer.id), max: MAX_ADDRESSES }));
}

export function POST(request: NextRequest) {
  return mutation(
    request,
    ({ body, customer }) => {
      const parsed = addressSchema.safeParse(body);
      if (!parsed.success) return json({ ok: false, error: "Confira os dados do endereço.", fields: fieldErrors(parsed.error) }, 400);
      const result = createAddress(customer!.id, parsed.data);
      if (!result.ok) return json({ ok: false, error: `Você pode guardar até ${MAX_ADDRESSES} endereços. Exclua um para adicionar outro.` }, 409);
      return json({ ok: true, address: result.address }, 201);
    },
    { auth: true },
  );
}
