import { NextResponse } from "next/server";
import { handleMercadoPagoNotification } from "@/lib/payments/webhook";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Recebe as notificações (webhooks) do Mercado Pago.
 * O Mercado Pago envia POST com ?data.id=...&type=payment e corpo JSON; a assinatura vem em x-signature/x-request-id.
 */
export async function POST(request: Request) {
  const url = new URL(request.url);
  let body: Record<string, unknown> = {};
  try {
    const parsed = await request.json();
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) body = parsed as Record<string, unknown>;
  } catch {
    // Alguns avisos chegam sem corpo JSON; os dados vêm da query string.
  }

  const data = body.data && typeof body.data === "object" ? (body.data as Record<string, unknown>) : {};
  const queryDataId = url.searchParams.get("data.id");
  const bodyDataId = data.id != null ? String(data.id) : null;
  const dataId = queryDataId ?? bodyDataId ?? url.searchParams.get("id");
  const type =
    url.searchParams.get("type") ??
    (typeof body.type === "string" ? body.type : null) ??
    url.searchParams.get("topic");

  const result = await handleMercadoPagoNotification({
    dataId,
    queryDataId,
    type,
    action: typeof body.action === "string" ? body.action : null,
    xSignature: request.headers.get("x-signature"),
    xRequestId: request.headers.get("x-request-id"),
  });

  return NextResponse.json(result.body, { status: result.status });
}
