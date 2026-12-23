import type { NextRequest } from "next/server";
import { addressSchema, deleteAddress, getAddress, updateAddress } from "@/lib/customer-addresses";
import { fieldErrors } from "@/lib/customer-auth";
import { json, mutation, notFound, readOnly } from "@/lib/customer-http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

export async function GET(request: NextRequest, { params }: Params) {
  const { id } = await params;
  return readOnly(request, (customer) => {
    const address = getAddress(customer.id, id);
    return address ? json({ ok: true, address }) : notFound();
  });
}

export async function PUT(request: NextRequest, { params }: Params) {
  const { id } = await params;
  return mutation(
    request,
    ({ body, customer }) => {
      const parsed = addressSchema.safeParse(body);
      if (!parsed.success) return json({ ok: false, error: "Confira os dados do endereço.", fields: fieldErrors(parsed.error) }, 400);
      const address = updateAddress(customer!.id, id, parsed.data);
      return address ? json({ ok: true, address }) : notFound();
    },
    { auth: true },
  );
}

export async function DELETE(request: NextRequest, { params }: Params) {
  const { id } = await params;
  return mutation(request, ({ customer }) => (deleteAddress(customer!.id, id) ? json({ ok: true }) : notFound()), { auth: true, noBody: true });
}
