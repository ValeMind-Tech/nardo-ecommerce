import type { Metadata } from "next";
import Link from "next/link";
import { PAYMENT_STATUS_LABEL } from "@/lib/payments/status";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { AccountFrame, Panel } from "@/components/account/frames";
import { LINK } from "@/components/account/ui";
import { formatBRL } from "@/lib/catalog";
import { getCustomerOrder } from "@/lib/customer-orders";
import { requireCustomer } from "@/lib/customer-page";
import { formatDate, fulfillmentText, orderCode } from "@/lib/customer-ui";
import type { OrderStatus } from "@/lib/db";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Detalhes do pedido | Atacado Nardo e Vera",
};

const STATUS_STYLE: Record<OrderStatus, string> = {
  novo: "bg-mk-action-tint text-cobalt-700",
  concluido: "bg-[#e9f6ef] text-mk-deal",
  cancelado: "bg-brick-50 text-brick-600",
};

export default async function PedidoDetalhePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const customer = await requireCustomer(`/conta/pedidos/${encodeURIComponent(id)}`);
  const order = getCustomerOrder(customer.id, id);
  if (!order) notFound();

  return (
    <AccountFrame
      active="pedidos"
      title={`Pedido ${orderCode(order.id)}`}
      intro={`Feito em ${formatDate(order.createdAt, true)}`}
    >
      <div className="space-y-5">
        <div>
          <Link href="/conta/pedidos" className={`inline-flex min-h-11 items-center gap-1.5 text-[14.5px] ${LINK}`}>
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Voltar para meus pedidos
          </Link>
        </div>

        <Panel>
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-mk-line pb-4">
            <div className="flex flex-wrap items-center gap-2.5">
              <span
                className={`inline-flex items-center rounded-full px-3 py-1 text-[13px] font-semibold ${
                  STATUS_STYLE[order.status] ?? "bg-mk-action-tint text-mk-ink"
                }`}
              >
                {order.statusLabel}
              </span>
              <span className="tabular-nums text-[14px] text-mk-soft">
                {order.itemCount} {order.itemCount === 1 ? "peça" : "peças"}
              </span>
            </div>
            <p className="tabular-nums font-display text-[1.35rem] font-bold text-mk-ink">{formatBRL(order.total)}</p>
          </div>

          {order.status === "novo" && !order.paymentStatus ? (
            <p className="mt-4 rounded-[14px] bg-mk-action-tint px-4 py-3 text-[14px] leading-6 text-mk-ink">
              Recebemos seu pedido. Confirmamos estoque, frete e detalhes pelo WhatsApp.
            </p>
          ) : null}

          <dl className="mt-4 grid gap-3.5 sm:grid-cols-2">
            <div className="conta-card px-4 py-3">
              <dt className="text-[13px] font-medium text-mk-soft">Entrega ou retirada</dt>
              <dd className="mt-0.5 text-[15px] font-semibold text-mk-ink">{fulfillmentText(order.fulfillment)}</dd>
            </div>
            <div className="conta-card px-4 py-3">
              <dt className="text-[13px] font-medium text-mk-soft">Pagamento escolhido</dt>
              <dd className="mt-0.5 text-[15px] font-semibold text-mk-ink">{order.payment || "A combinar no WhatsApp"}</dd>
              {order.paymentStatus ? <dd className="mt-1 text-sm text-mk-soft">{PAYMENT_STATUS_LABEL[order.paymentStatus]}</dd> : null}
            </div>
            {order.address || order.city ? (
              <div className="conta-card px-4 py-3 sm:col-span-2">
                <dt className="text-[13px] font-medium text-mk-soft">Endereço informado</dt>
                <dd className="mt-0.5 text-[15px] text-mk-ink">
                  {[order.address, order.city].filter(Boolean).join(" · ")}
                </dd>
              </div>
            ) : null}
            {order.notes ? (
              <div className="conta-card px-4 py-3 sm:col-span-2">
                <dt className="text-[13px] font-medium text-mk-soft">Observações</dt>
                <dd className="mt-0.5 whitespace-pre-line text-[14.5px] leading-6 text-mk-ink">{order.notes}</dd>
              </div>
            ) : null}
          </dl>
        </Panel>

        <Panel title="Itens do pedido" headingId="pedido-itens">
          <ul className="mt-4 divide-y divide-mk-line">
            {order.items.map((item, idx) => (
              <li key={`${item.productId}-${item.variant}-${idx}`} className="flex items-start justify-between gap-4 py-3.5 first:pt-0 last:pb-0">
                <div className="min-w-0">
                  <p className="text-[15px] font-semibold text-mk-ink">{item.name}</p>
                  {item.variant ? <p className="mt-0.5 text-[13.5px] text-mk-soft">{item.variant}</p> : null}
                  <p className="tabular-nums mt-1 text-[13.5px] text-mk-soft">
                    {item.quantity} × {formatBRL(item.unitPrice)}
                  </p>
                </div>
                <p className="tabular-nums shrink-0 text-[15px] font-semibold text-mk-ink">{formatBRL(item.lineTotal)}</p>
              </li>
            ))}
          </ul>

          <dl className="mt-5 space-y-2 border-t border-mk-line pt-4 text-[14.5px]">
            <div className="flex justify-between gap-4 text-mk-soft">
              <dt>Subtotal</dt>
              <dd className="tabular-nums font-medium text-mk-ink">{formatBRL(order.subtotal)}</dd>
            </div>
            {order.discount > 0 ? (
              <div className="flex justify-between gap-4 text-mk-deal">
                <dt>Desconto {order.couponCode ? `(${order.couponCode})` : ""}</dt>
                <dd className="tabular-nums font-semibold">- {formatBRL(order.discount)}</dd>
              </div>
            ) : null}
            <div className="flex justify-between gap-4 border-t border-mk-line pt-2.5 text-[16px] font-bold text-mk-ink">
              <dt>Total estimado</dt>
              <dd className="tabular-nums">{formatBRL(order.total)}</dd>
            </div>
          </dl>
        </Panel>
      </div>
    </AccountFrame>
  );
}
