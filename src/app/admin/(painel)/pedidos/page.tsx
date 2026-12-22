import Link from "next/link";
import { CheckCircle2, MessageCircle, RefreshCcw, RotateCcw, ShoppingBag, XCircle } from "lucide-react";
import { PageHeader } from "@/components/admin/PageHeader";
import { ConfirmSubmitButton } from "@/components/admin/ConfirmSubmitButton";
import { SuccessBanner } from "@/components/admin/FormParts";
import { orderStatusAction, refundOrderPaymentAction } from "@/app/admin/actions";
import { listOrders, type Order, type OrderStatus, type PaymentStatus } from "@/lib/db";
import { formatBRL } from "@/lib/catalog";
import { requireAdmin } from "@/lib/auth";
import {
  describeMercadoPagoDetail,
  isPaymentStatus,
  PAYMENT_STATUS_LABEL,
  PAYMENT_STATUS_ORDER,
} from "@/lib/payments/status";

export const dynamic = "force-dynamic";

const STATUS_LABEL: Record<OrderStatus, string> = {
  novo: "Novo",
  concluido: "Concluído",
  cancelado: "Cancelado",
};

const STATUS_STYLE: Record<OrderStatus, string> = {
  novo: "bg-cobalt-100 text-cobalt-700",
  concluido: "bg-mk-deal/[0.08] text-mk-deal",
  cancelado: "bg-brick-50 text-brick-600",
};

const PAYMENT_BADGE_STYLE: Record<PaymentStatus, string> = {
  pago: "bg-mk-deal/[0.08] text-mk-deal",
  pendente: "bg-cobalt-100 text-cobalt-700",
  em_analise: "bg-gold-300/25 text-gold-800",
  recusado: "bg-brick-50 text-brick-600",
  estornado: "bg-[#eef3fb] text-mk-soft",
  cancelado: "bg-brick-50 text-brick-600",
};

const FULFILLMENT_LABEL = {
  retirada: "Retirada na loja",
  delivery: "Delivery",
  envio: "Envio para outra cidade",
};

const dateTime = new Intl.DateTimeFormat("pt-BR", {
  day: "2-digit",
  month: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "America/Sao_Paulo",
});

function whatsappHref(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  return `https://wa.me/${digits.length >= 12 ? digits : `55${digits}`}`;
}

function ordersHref(params: { status?: string; pagamento?: string }): string {
  const query = new URLSearchParams();
  if (params.status) query.set("status", params.status);
  if (params.pagamento) query.set("pagamento", params.pagamento);
  const qs = query.toString();
  return qs ? `/admin/pedidos?${qs}` : "/admin/pedidos";
}

function StatusButton({ order, status, label, icon: Icon }: { order: Order; status: OrderStatus; label: string; icon: typeof CheckCircle2 }) {
  return (
    <form action={orderStatusAction}>
      <input type="hidden" name="id" value={order.id} />
      <input type="hidden" name="status" value={status} />
      <button
        type="submit"
        className={`inline-flex min-h-9 items-center gap-1.5 rounded-[9px] px-2.5 text-[13px] font-semibold transition-colors ${
          status === "cancelado"
            ? "text-brick-600 hover:bg-brick-50"
            : status === "concluido"
              ? "text-mk-deal hover:bg-mk-deal/[0.08]"
              : "text-mk-soft hover:bg-[#f2f5fb] hover:text-mk-ink"
        }`}
      >
        <Icon className="h-3.5 w-3.5" aria-hidden="true" />
        {label}
      </button>
    </form>
  );
}

export default async function AdminOrdersPage({
  searchParams,
}: {
  searchParams: Promise<{
    status?: string;
    pagamento?: string;
    atualizado?: string;
    estorno?: string;
    erro?: string;
  }>;
}) {
  await requireAdmin();
  const { status = "", pagamento = "", atualizado, estorno, erro } = await searchParams;
  const orders = listOrders(200);
  const counts = { novo: 0, concluido: 0, cancelado: 0 } as Record<OrderStatus, number>;
  for (const order of orders) counts[order.status] += 1;
  const statusFiltered = status && status in counts ? orders.filter((order) => order.status === status) : orders;

  const hasPayments = orders.some((order) => Boolean(order.paymentStatus));
  const paymentCounts = {} as Partial<Record<PaymentStatus, number>>;
  for (const order of statusFiltered) {
    if (order.paymentStatus) paymentCounts[order.paymentStatus] = (paymentCounts[order.paymentStatus] ?? 0) + 1;
  }
  const paymentFilter: PaymentStatus | "" = isPaymentStatus(pagamento) ? pagamento : "";
  const filtered = paymentFilter
    ? statusFiltered.filter((order) => order.paymentStatus === paymentFilter)
    : statusFiltered;

  const tabs = [
    { value: "", label: "Todos", count: orders.length },
    { value: "novo", label: "Novos", count: counts.novo },
    { value: "concluido", label: "Concluídos", count: counts.concluido },
    { value: "cancelado", label: "Cancelados", count: counts.cancelado },
  ];
  const paymentTabs = PAYMENT_STATUS_ORDER.filter((value) => (paymentCounts[value] ?? 0) > 0);

  const successMessage =
    estorno === "1"
      ? "Estorno aprovado no Mercado Pago. O pedido foi marcado como estornado."
      : estorno === "pendente"
        ? "Estorno solicitado. O Mercado Pago ainda está processando — o status será atualizado pela notificação."
        : atualizado
          ? "Pedido atualizado."
          : undefined;

  return (
    <>
      <PageHeader
        title="Pedidos"
        description="Pedidos do site com status de pagamento do Mercado Pago. Confirme a entrega, estorne pagamentos aprovados e acompanhe os pedidos do WhatsApp."
      />

      <div className="mt-4 space-y-2">
        <SuccessBanner message={successMessage} />
        {erro ? (
          <p role="alert" className="rounded-[12px] bg-brick-50 px-3 py-2.5 text-[13px] font-medium text-brick-600">
            {erro}
          </p>
        ) : null}
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        {tabs.map((tab) => {
          const active = status === tab.value;
          return (
            <Link
              key={tab.value}
              href={ordersHref({ status: tab.value, pagamento: paymentFilter })}
              className={`inline-flex min-h-10 items-center gap-2 rounded-full border px-3.5 text-[13px] font-semibold transition-colors ${
                active
                  ? "border-cobalt-700 bg-cobalt-700 text-white"
                  : "border-mk-line bg-white text-mk-ink hover:border-cobalt-200 hover:bg-cobalt-50/60"
              }`}
            >
              {tab.label}
              <span
                className={`rounded-full px-1.5 py-0.5 text-[11px] tabular-nums ${
                  active ? "bg-white/20" : "bg-[#eef3fb] text-mk-soft"
                }`}
              >
                {tab.count}
              </span>
            </Link>
          );
        })}
      </div>

      {hasPayments ? (
        <div className="mt-3 flex flex-wrap items-center gap-2" aria-label="Filtrar por status de pagamento">
          <span className="text-[12px] font-semibold text-mk-soft">Pagamento:</span>
          <Link
            href={ordersHref({ status, pagamento: "" })}
            aria-current={!paymentFilter ? "true" : undefined}
            className={`inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 text-[12px] font-semibold transition-colors ${
              !paymentFilter
                ? "border-cobalt-700 bg-cobalt-50 text-cobalt-700"
                : "border-mk-line bg-white text-mk-soft hover:border-cobalt-200 hover:text-mk-ink"
            }`}
          >
            Todos
            <span className="tabular-nums opacity-70">{statusFiltered.length}</span>
          </Link>
          {paymentTabs.map((value) => {
            const active = paymentFilter === value;
            return (
              <Link
                key={value}
                href={ordersHref({ status, pagamento: value })}
                aria-current={active ? "true" : undefined}
                className={`inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 text-[12px] font-semibold transition-colors ${
                  active
                    ? "border-cobalt-700 bg-cobalt-50 text-cobalt-700"
                    : "border-mk-line bg-white text-mk-soft hover:border-cobalt-200 hover:text-mk-ink"
                }`}
              >
                {PAYMENT_STATUS_LABEL[value]}
                <span className="tabular-nums opacity-70">{paymentCounts[value] ?? 0}</span>
              </Link>
            );
          })}
        </div>
      ) : null}

      {filtered.length === 0 ? (
        <div className="mt-5 rounded-[18px] border border-dashed border-mk-line bg-white px-6 py-14 text-center">
          <ShoppingBag className="mx-auto h-8 w-8 text-mk-soft" aria-hidden="true" />
          <p className="mt-3 font-display text-[18px] font-bold text-mk-ink">
            {orders.length === 0 ? "Nenhum pedido ainda" : "Nenhum pedido neste filtro"}
          </p>
          <p className="mx-auto mt-1 max-w-md text-[14px] leading-5 text-mk-soft">
            {orders.length === 0
              ? "Cada pedido enviado pelo checkout aparece aqui automaticamente, com os itens e o total do momento."
              : "Troque o filtro para ver os outros pedidos."}
          </p>
        </div>
      ) : (
        <ul className="mt-5 flex flex-col gap-3">
          {filtered.map((order) => {
            const canComplete =
              order.status !== "concluido" && (order.paymentStatus === undefined || order.paymentStatus === "pago");
            const canCancel = order.status !== "cancelado" && order.paymentStatus !== "pago";
            const canRefund = order.paymentStatus === "pago" && Boolean(order.mpPaymentId);
            const detail = describeMercadoPagoDetail(order.paymentDetail);

            return (
              <li key={order.id} className="rounded-[18px] border border-mk-line bg-white p-4 sm:p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-2 text-[15px] font-semibold text-mk-ink">
                      {order.customerName}
                      <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${STATUS_STYLE[order.status]}`}>
                        {STATUS_LABEL[order.status]}
                      </span>
                      {order.paymentStatus ? (
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${PAYMENT_BADGE_STYLE[order.paymentStatus]}`}
                        >
                          {PAYMENT_STATUS_LABEL[order.paymentStatus]}
                        </span>
                      ) : null}
                    </p>
                    <p className="mt-0.5 text-[12px] text-mk-soft">
                      <span className="font-mono">{order.id}</span> · {dateTime.format(new Date(order.createdAt))}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center justify-end gap-1">
                    {canComplete ? (
                      <StatusButton order={order} status="concluido" label="Concluir" icon={CheckCircle2} />
                    ) : null}
                    {order.status === "cancelado" ? (
                      <StatusButton order={order} status="novo" label="Reabrir" icon={RotateCcw} />
                    ) : canCancel ? (
                      <StatusButton order={order} status="cancelado" label="Cancelar" icon={XCircle} />
                    ) : null}
                    {canRefund ? (
                      <form action={refundOrderPaymentAction}>
                        <input type="hidden" name="id" value={order.id} />
                        <ConfirmSubmitButton
                          confirmMessage={`Estornar ${formatBRL(order.total)} no Mercado Pago? O valor volta para o cliente e o pedido fica marcado como estornado.`}
                          className="inline-flex min-h-9 items-center gap-1.5 rounded-[9px] px-2.5 text-[13px] font-semibold text-brick-600 transition-colors hover:bg-brick-50"
                        >
                          <RefreshCcw className="h-3.5 w-3.5" aria-hidden="true" />
                          Estornar pagamento
                        </ConfirmSubmitButton>
                      </form>
                    ) : null}
                  </div>
                </div>

                <div className="mt-3 grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto]">
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-mk-soft">
                      <span className="font-semibold text-mk-ink">{FULFILLMENT_LABEL[order.fulfillment]}</span>
                      {order.city ? <span>{order.city}</span> : null}
                      <span>
                        Pagamento: <span className="font-medium text-mk-ink">{order.paymentMethod ?? order.payment}</span>
                      </span>
                    </p>
                    {order.paymentStatus ? (
                      <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[12px] text-mk-soft">
                        <span>Mercado Pago: {detail || PAYMENT_STATUS_LABEL[order.paymentStatus]}</span>
                        {order.mpPaymentId ? (
                          <span>
                            · <span className="font-mono">#{order.mpPaymentId}</span>
                          </span>
                        ) : null}
                        {order.paidAt ? <span>· pago em {dateTime.format(new Date(order.paidAt))}</span> : null}
                      </p>
                    ) : null}
                    {order.address ? <p className="mt-0.5 text-[12px] text-mk-soft">{order.address}</p> : null}
                    {order.customerEmail ? <p className="mt-0.5 text-[12px] text-mk-soft">{order.customerEmail}</p> : null}
                    <ul className="mt-2 flex flex-col gap-1 text-[13px] text-mk-ink">
                      {order.items.map((item) => (
                        <li key={`${item.productId}-${item.variant}`} className="flex justify-between gap-3">
                          <span className="min-w-0 truncate">
                            {item.quantity}× {item.name}
                            <span className="text-mk-soft"> · {item.variant}</span>
                          </span>
                          <span className="shrink-0 tabular-nums text-mk-soft">{formatBRL(item.lineTotal)}</span>
                        </li>
                      ))}
                    </ul>
                    {order.notes ? (
                      <p className="mt-2 rounded-[8px] bg-[#f7f9fe] px-2.5 py-2 text-[12px] leading-4 text-mk-soft">
                        Observação: {order.notes}
                      </p>
                    ) : null}
                  </div>

                  <div className="sm:text-right">
                    <p className="text-[12px] text-mk-soft">Total do pedido</p>
                    <p className="text-[20px] font-bold tabular-nums text-mk-ink">{formatBRL(order.total)}</p>
                    {order.couponCode ? (
                      <p className="text-[12px] text-mk-soft">
                        Cupom {order.couponCode} · -{formatBRL(order.discount)}
                      </p>
                    ) : null}
                    <a
                      href={whatsappHref(order.customerPhone)}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-2 inline-flex min-h-9 items-center gap-1.5 rounded-[9px] px-2.5 text-[13px] font-semibold text-mk-deal hover:bg-mk-deal/[0.08]"
                    >
                      <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                      {order.customerPhone}
                    </a>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
