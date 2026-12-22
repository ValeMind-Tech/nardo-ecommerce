import type { Metadata } from "next";
import Link from "next/link";
import { PAYMENT_STATUS_LABEL } from "@/lib/payments/status";
import { ArrowRight, ChevronLeft, ChevronRight, Package } from "lucide-react";
import { AccountFrame, Panel } from "@/components/account/frames";
import { BTN_PRIMARY, BTN_SECONDARY } from "@/components/account/ui";
import { formatBRL } from "@/lib/catalog";
import { listCustomerOrders } from "@/lib/customer-orders";
import { requireCustomer } from "@/lib/customer-page";
import { formatDate, orderCode, pageFromQuery } from "@/lib/customer-ui";
import type { OrderStatus } from "@/lib/db";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Meus pedidos | Atacado Nardo e Vera",
};

const STATUS_STYLE: Record<OrderStatus, string> = {
  novo: "bg-mk-action-tint text-cobalt-700",
  concluido: "bg-[#e9f6ef] text-mk-deal",
  cancelado: "bg-brick-50 text-brick-600",
};

export default async function PedidosPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const customer = await requireCustomer("/conta/pedidos");
  const query = await searchParams;
  const requestedPage = pageFromQuery(query.pagina);
  const pageSize = 10;
  const data = listCustomerOrders(customer.id, requestedPage, pageSize);
  const currentPage = Math.min(requestedPage, data.totalPages);
  const listing = currentPage === requestedPage ? data : listCustomerOrders(customer.id, currentPage, pageSize);

  return (
    <AccountFrame
      active="pedidos"
      title="Meus pedidos"
      intro="Acompanhe os pedidos feitos enquanto você estava conectado na sua conta."
    >
      <div className="space-y-4">
        <p className="rounded-[16px] border border-mk-line bg-[#ffffffcf] px-4 py-3 text-[14px] leading-6 text-mk-soft">
          Pedidos feitos antes de entrar na conta, ou sem entrar, não aparecem aqui.
        </p>

        <Panel>
          {listing.orders.length === 0 ? (
            <div className="conta-card px-5 py-9 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-mk-action-tint text-cobalt-700">
                <Package className="h-6 w-6" aria-hidden="true" />
              </div>
              <p className="mx-auto mt-3 max-w-[38ch] text-[15px] leading-6 text-mk-soft">
                Você ainda não fez pedidos por aqui. Quando fizer, eles aparecem nesta lista.
              </p>
              <div className="mt-5">
                <Link href="/catalogo" className={BTN_PRIMARY}>
                  Ver produtos
                </Link>
              </div>
            </div>
          ) : (
            <>
              <ul className="space-y-3">
                {listing.orders.map((order) => (
                  <li key={order.id} className="conta-card p-4 sm:p-5">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="tabular-nums font-display text-[1.05rem] font-bold tracking-[-0.02em] text-mk-ink">
                            Pedido {orderCode(order.id)}
                          </span>
                          <span
                            className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[12px] font-semibold ${
                              STATUS_STYLE[order.status] ?? "bg-mk-action-tint text-mk-ink"
                            }`}
                          >
                            {order.statusLabel}
                          </span>
                        </div>
                        <p className="mt-1 text-[13.5px] text-mk-soft">
                          {formatDate(order.createdAt, true)} ·{" "}
                          <span className="tabular-nums">
                            {order.itemCount} {order.itemCount === 1 ? "peça" : "peças"}
                          </span>
                        </p>
                        {order.paymentStatus ? (
                          <p className="mt-2 text-[13.5px] font-semibold text-mk-ink">{PAYMENT_STATUS_LABEL[order.paymentStatus]}</p>
                        ) : null}
                        {order.status === "novo" && !order.paymentStatus ? (
                          <p className="mt-2 text-[13.5px] leading-5 text-mk-soft">
                            Recebemos seu pedido. Confirmamos os detalhes pelo WhatsApp.
                          </p>
                        ) : null}
                      </div>

                      <div className="flex items-center gap-4 sm:flex-col sm:items-end sm:gap-2">
                        <p className="tabular-nums font-display text-[1.15rem] font-bold text-mk-ink">
                          {formatBRL(order.total)}
                        </p>
                        <Link
                          href={`/conta/pedidos/${encodeURIComponent(order.id)}`}
                          className="inline-flex min-h-11 items-center gap-1.5 rounded-[12px] bg-mk-action-tint px-3.5 text-[14px] font-semibold text-cobalt-700 transition-colors hover:bg-[#d5e2ff]"
                        >
                          Ver detalhes
                          <ArrowRight className="h-4 w-4" aria-hidden="true" />
                        </Link>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>

              {listing.totalPages > 1 ? (
                <nav aria-label="Páginas de pedidos" className="mt-5 flex items-center justify-between gap-3 border-t border-mk-line pt-4">
                  {currentPage > 1 ? (
                    <Link href={`/conta/pedidos?pagina=${currentPage - 1}`} className={BTN_SECONDARY}>
                      <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                      Anterior
                    </Link>
                  ) : (
                    <span className="inline-flex min-h-12 items-center gap-1.5 rounded-[16px] bg-mk-line/45 px-5 text-[15px] font-semibold text-mk-soft/70">
                      <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                      Anterior
                    </span>
                  )}

                  <span className="tabular-nums text-[14px] font-semibold text-mk-soft">
                    Página {currentPage} de {listing.totalPages}
                  </span>

                  {currentPage < listing.totalPages ? (
                    <Link href={`/conta/pedidos?pagina=${currentPage + 1}`} className={BTN_SECONDARY}>
                      Próxima
                      <ChevronRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                  ) : (
                    <span className="inline-flex min-h-12 items-center gap-1.5 rounded-[16px] bg-mk-line/45 px-5 text-[15px] font-semibold text-mk-soft/70">
                      Próxima
                      <ChevronRight className="h-4 w-4" aria-hidden="true" />
                    </span>
                  )}
                </nav>
              ) : null}
            </>
          )}
        </Panel>
      </div>
    </AccountFrame>
  );
}
