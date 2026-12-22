import { NextResponse } from "next/server";
import { findOrderById } from "@/lib/db";
import { syncOrderPayment, verifyOrderToken } from "@/lib/payments/service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Consulta pública do pedido (protegida pelo token da página /pedido/[id]?token=...).
 * Sincroniza o pagamento pendente com o Mercado Pago e devolve o status atual.
 * O polling da página do pedido usa esta rota (sem busca por external_reference para não pesar a API do MP).
 */
export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const token = new URL(request.url).searchParams.get("token");
  const order = findOrderById(id);
  if (!order || !verifyOrderToken(order, token)) {
    return NextResponse.json({ ok: false, error: "Pedido não encontrado." }, { status: 404 });
  }

  const synced = (await syncOrderPayment(order.id, { search: false })) ?? order;
  return NextResponse.json(
    {
      ok: true,
      id: synced.id,
      orderStatus: synced.status,
      paymentStatus: synced.paymentStatus ?? null,
      paymentDetail: synced.paymentDetail ?? "",
      paymentMethod: synced.paymentMethod ?? "",
      paidAt: synced.paidAt ?? null,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
