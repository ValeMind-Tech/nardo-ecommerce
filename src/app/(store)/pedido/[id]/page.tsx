import Link from "next/link";
import type { Metadata } from "next";
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  CreditCard,
  Lock,
  MessageCircle,
  RotateCcw,
  ShoppingBag,
  Tag,
  XCircle,
  type LucideIcon,
} from "lucide-react";
import { CardPaymentBrick } from "@/components/payments/CardPaymentBrick";
import { PaymentStatusPoller } from "@/components/payments/PaymentStatusPoller";
import { PixPanel } from "@/components/payments/PixPanel";
import { formatBRL } from "@/lib/catalog";
import { findOrderById, readSettings, type Order } from "@/lib/db";
import { getMercadoPagoConfig, isMercadoPagoCardConfigured, isMercadoPagoConfigured } from "@/lib/payments/config";
import { getOrderPixData, syncOrderPayment, verifyOrderToken } from "@/lib/payments/service";
import {
  describeMercadoPagoDetail,
  PAYMENT_FLOW_LABEL,
  PAYMENT_STATUS_LABEL,
} from "@/lib/payments/status";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Acompanhar pedido | Atacado Nardo e Vera",
  description: "Acompanhe o pagamento e o andamento do seu pedido.",
  robots: { index: false, follow: false },
};

const PANEL = "premium-checkout bg-white rounded-[22px]";

const FULFILLMENT_LABEL = {
  retirada: "Retirada na loja",
  delivery: "Delivery regional",
  envio: "Envio para outra cidade",
} as const;

const dateTime = new Intl.DateTimeFormat("pt-BR", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "America/Sao_Paulo",
});

type Tone = "success" | "error" | "info" | "waiting" | "neutral";

const TONE_BORDER: Record<Tone, string> = {
  success: "border-mk-deal",
  error: "border-brick-600",
  info: "border-gold-300",
  waiting: "border-cobalt-700",
  neutral: "border-mk-line",
};

const TONE_ICON: Record<Tone, string> = {
  success: "text-mk-deal",
  error: "text-brick-600",
  info: "text-gold-800",
  waiting: "text-cobalt-700",
  neutral: "text-mk-soft",
};

const BADGE_STYLE: Record<string, string> = {
  pago: "bg-mk-deal/[0.08] text-mk-deal",
  pendente: "bg-cobalt-100 text-cobalt-700",
  em_analise: "bg-gold-300/25 text-gold-800",
  recusado: "bg-brick-50 text-brick-600",
  estornado: "bg-[#eef3fb] text-mk-soft",
  cancelado: "bg-brick-50 text-brick-600",
};

interface StatusView {
  tone: Tone;
  Icon: LucideIcon;
  title: string;
  text: string;
}

function buildStatusView(order: Order): StatusView {
  const detail = describeMercadoPagoDetail(order.paymentDetail);
  const prefix = detail ? `${detail}. ` : "";

  if (order.status === "cancelado") {
    if (order.paymentStatus === "pago") {
      return {
        tone: "error",
        Icon: XCircle,
        title: "Pedido cancelado com pagamento aprovado",
        text: "A loja cancelou este pedido. Fale com a loja pelo WhatsApp para combinar o estorno do valor pago.",
      };
    }
    return {
      tone: "neutral",
      Icon: XCircle,
      title: "Pedido cancelado",
      text: "Este pedido foi cancelado pela loja. Se tiver dúvidas, fale com a loja pelo WhatsApp.",
    };
  }

  switch (order.paymentStatus) {
    case "pago":
      return {
        tone: "success",
        Icon: CheckCircle2,
        title: "Pagamento confirmado!",
        text: "Recebemos a confirmação do Mercado Pago. A loja já foi avisada e vai preparar seu pedido.",
      };
    case "estornado":
      return {
        tone: "neutral",
        Icon: RotateCcw,
        title: "Pagamento estornado",
        text: `${prefix}O valor foi devolvido pelo Mercado Pago. Se tiver dúvidas, fale com a loja.`,
      };
    case "cancelado":
      return {
        tone: "neutral",
        Icon: XCircle,
        title: "Pagamento cancelado",
        text: "Este pagamento não foi concluído. Você pode fazer um novo pedido pelo catálogo ou falar com a loja.",
      };
    case "recusado":
      return {
        tone: "error",
        Icon: XCircle,
        title: "Pagamento recusado",
        text: `${prefix}${
          order.paymentFlow === "card"
            ? "Tente novamente com outro cartão abaixo."
            : "Você pode tentar pagar novamente pelo Mercado Pago."
        }`,
      };
    case "em_analise":
      return {
        tone: "info",
        Icon: Clock,
        title: "Pagamento em análise",
        text: `${prefix}O Mercado Pago está analisando o pagamento. O status muda aqui automaticamente.`,
      };
    case "pendente":
      return {
        tone: "waiting",
        Icon: Clock,
        title: "Aguardando pagamento",
        text:
          order.paymentFlow === "pix"
            ? "Pague com o QR Code Pix ou use o código copia e cola. A confirmação aparece aqui automaticamente."
            : order.paymentFlow === "card"
              ? order.mpPaymentId
                ? "Estamos aguardando a confirmação do pagamento com cartão pelo Mercado Pago. O status muda aqui automaticamente."
                : "Finalize o pagamento com cartão abaixo. O ambiente é protegido pelo Mercado Pago."
              : "Conclua o pagamento na página segura do Mercado Pago. Se você acabou de pagar, aguarde alguns instantes.",
      };
    default:
      return {
        tone: "neutral",
        Icon: ShoppingBag,
        title: "Pedido registrado",
        text: "A loja vai confirmar os detalhes do pedido pelo WhatsApp.",
      };
  }
}

function InvalidOrder() {
  return (
    <div className="mx-auto max-w-[80rem] px-4 py-8 sm:px-8 sm:py-14">
      <div className={`${PANEL} mx-auto max-w-lg px-6 py-10 text-center`}>
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-mk-action-tint text-cobalt-700">
          <ShoppingBag className="h-6 w-6" aria-hidden="true" />
        </div>
        <h1 className="mt-4 text-[22px] font-semibold text-mk-ink">Link do pedido inválido</h1>
        <p className="mt-2 text-[14px] leading-5 text-mk-soft">
          Confira se copiou o endereço completo enviado depois do pedido. Para acompanhar ou pagar, fale com a loja pelo
          WhatsApp.
        </p>
        <Link
          href="/"
          className="mt-6 inline-flex h-12 items-center rounded-[4px] bg-cobalt-700 px-6 text-[15px] font-semibold text-white transition-colors hover:bg-cobalt-800"
        >
          Voltar para a loja
        </Link>
      </div>
    </div>
  );
}

export default async function OrderPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ token?: string; payment_id?: string; collection_id?: string }>;
}) {
  const [{ id }, { token, payment_id, collection_id }] = await Promise.all([params, searchParams]);
  const found = findOrderById(id);
  if (!found || !verifyOrderToken(found, token)) return <InvalidOrder />;
  const orderToken = String(token ?? "");

  // Ao abrir a página, concilia o pagamento com o Mercado Pago: no retorno do Checkout Pro usa o
  // payment_id/collection_id recebido na URL; senão busca pela referência do pedido (external_reference).
  const returnPaymentId = String(payment_id ?? collection_id ?? "").trim() || null;
  const order = (await syncOrderPayment(found.id, { search: true, paymentId: returnPaymentId })) ?? found;
  const config = getMercadoPagoConfig();
  const paymentsConfigured = isMercadoPagoConfigured(config);
  const cardConfigured = isMercadoPagoCardConfigured(config);
  const { store } = readSettings();

  const status = order.paymentStatus ?? null;
  const flow = order.paymentFlow ?? null;
  const paid = status === "pago";
  const finished = paid || status === "estornado" || status === "cancelado" || order.status === "cancelado";
  const activePending = !finished && (status === "pendente" || status === "em_analise");

  const pixData = flow === "pix" && status === "pendente" ? await getOrderPixData(order) : null;
  // Com um pagamento em processamento já registrado, esconde o formulário para evitar cobrança em duplicidade.
  const showCard =
    flow === "card" &&
    order.status !== "cancelado" &&
    (status === "recusado" || (status === "pendente" && !order.mpPaymentId));
  const showCheckoutPro = flow === "checkout_pro" && order.status !== "cancelado" && (status === "pendente" || status === "recusado");
  const showPoller =
    !finished &&
    (status === "em_analise" || (status === "pendente" && (flow !== "card" || Boolean(order.mpPaymentId))));

  const view = buildStatusView(order);
  const pieces = order.items.reduce((sum, item) => sum + item.quantity, 0);
  const methodLabel = order.paymentMethod || (flow ? PAYMENT_FLOW_LABEL[flow] : order.payment);
  const helpUrl = `https://wa.me/${store.whatsappDigits}?text=${encodeURIComponent(
    `Olá! Preciso de ajuda com o pedido ${order.id} (${order.customerName}).`,
  )}`;
  const selfUrl = `/pedido/${encodeURIComponent(order.id)}?token=${encodeURIComponent(orderToken)}`;

  return (
    <div className="mx-auto max-w-[80rem] pb-8 sm:px-[clamp(1.25rem,3vw,2rem)]">
      <div className="px-4 pt-3 sm:px-0 sm:pt-4">
        <Link
          href="/catalogo"
          className="-ml-1 inline-flex min-h-11 items-center gap-1.5 px-1 text-[14px] font-semibold text-cobalt-700 hover:underline"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Continuar comprando
        </Link>
        <h1 className="mt-1 text-[22px] font-semibold leading-7 text-mk-ink sm:text-[24px]">Acompanhar pedido</h1>
        <p className="mt-1 max-w-2xl text-[14px] text-mk-soft">
          Pedido <span className="font-mono text-[13px] font-semibold text-mk-ink">{order.id}</span> feito em{" "}
          {dateTime.format(new Date(order.createdAt))}. Guarde este link para consultar o pagamento e o andamento.
        </p>
      </div>

      <div className="mt-4 grid gap-3 lg:grid-cols-[minmax(0,1fr)_24rem] lg:items-start lg:gap-4">
        <div className="space-y-3">
          <section className={`${PANEL} border-t-4 p-4 sm:p-6 ${TONE_BORDER[view.tone]}`} aria-live="polite">
            <div className="flex items-start gap-3">
              <view.Icon className={`mt-0.5 h-6 w-6 shrink-0 ${TONE_ICON[view.tone]}`} aria-hidden="true" />
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-[18px] font-semibold text-mk-ink">{view.title}</h2>
                  {status ? (
                    <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${BADGE_STYLE[status] ?? "bg-[#eef3fb] text-mk-soft"}`}>
                      {PAYMENT_STATUS_LABEL[status]}
                    </span>
                  ) : null}
                </div>
                <p className="mt-1 text-[14px] leading-5 text-mk-soft">{view.text}</p>
                {paid ? (
                  <p className="mt-2 text-[13px] text-mk-soft">
                    Pago via <strong className="font-semibold text-mk-ink">{methodLabel}</strong>
                    {order.paidAt ? ` em ${dateTime.format(new Date(order.paidAt))}` : ""}.
                  </p>
                ) : null}
                {order.status === "cancelado" && status === "pago" ? (
                  <p className="mt-2 rounded-[4px] border-l-4 border-brick-600 bg-brick-50 px-3 py-2 text-[13px] leading-5 text-brick-600">
                    O pedido está cancelado, mas o pagamento consta como aprovado. Fale com a loja para combinar o estorno.
                  </p>
                ) : null}
              </div>
            </div>

            {flow === "pix" && status === "pendente" && pixData ? (
              <PixPanel
                qrCode={pixData.qr_code}
                qrCodeBase64={pixData.qr_code_base64}
                ticketUrl={pixData.ticket_url}
                amount={order.total}
              />
            ) : null}

            {flow === "pix" && status === "pendente" && !pixData ? (
              <div className="mt-4 rounded-[4px] border border-mk-line bg-mk-ground/40 px-3 py-3 text-[14px] leading-5 text-mk-ink">
                <p>Não foi possível carregar o QR Code Pix agora. Atualize a página em instantes.</p>
                <a href={selfUrl} className="mt-2 inline-flex min-h-10 items-center font-semibold text-cobalt-700 hover:underline">
                  Atualizar página
                </a>
              </div>
            ) : null}

            {showCheckoutPro ? (
              <div className="mt-4">
                {paymentsConfigured && order.mpInitPoint ? (
                  <>
                    <a
                      href={order.mpInitPoint}
                      className="inline-flex h-12 items-center justify-center gap-2 rounded-[4px] bg-cobalt-700 px-5 text-[15px] font-semibold text-white transition-colors hover:bg-cobalt-800"
                    >
                      <Lock className="h-4 w-4" aria-hidden="true" />
                      {status === "recusado" ? "Tentar pagar novamente no Mercado Pago" : "Pagar no Mercado Pago"}
                    </a>
                    <p className="mt-2 text-[13px] leading-5 text-mk-soft">
                      Você será levado para a página segura do Mercado Pago — Pix, cartão ou boleto — e volta para cá depois de
                      pagar. Valor: <strong className="font-semibold tabular-nums text-mk-ink">{formatBRL(order.total)}</strong>.
                    </p>
                  </>
                ) : (
                  <p className="rounded-[4px] border border-mk-line bg-mk-ground/40 px-3 py-2.5 text-[13px] leading-5 text-mk-soft">
                    O link do Mercado Pago não está disponível agora. Fale com a loja pelo WhatsApp para concluir o pagamento.
                  </p>
                )}
              </div>
            ) : null}

            {showCard ? (
              <div id="pagar" className="mt-4 scroll-mt-28 border-t border-mk-line pt-4">
                <h3 className="flex items-center gap-2 text-[16px] font-semibold text-mk-ink">
                  <CreditCard className="h-5 w-5 text-cobalt-700" aria-hidden="true" />
                  {status === "recusado" ? "Tentar novamente com cartão" : "Pagar com cartão"}
                </h3>
                <p className="mt-1 text-[13px] leading-5 text-mk-soft">
                  Crédito ou débito em até 12x, processado pelo Mercado Pago. Valor:{" "}
                  <strong className="font-semibold tabular-nums text-mk-ink">{formatBRL(order.total)}</strong>.
                </p>
                {cardConfigured ? (
                  <CardPaymentBrick
                    orderId={order.id}
                    token={orderToken}
                    amount={order.total}
                    publicKey={config.publicKey}
                    payerEmail={order.customerEmail}
                  />
                ) : (
                  <p className="mt-3 rounded-[4px] border border-mk-line bg-mk-ground/40 px-3 py-2.5 text-[13px] leading-5 text-mk-soft">
                    Pagamento com cartão indisponível no momento. Escolha outra forma ou fale com a loja pelo WhatsApp.
                  </p>
                )}
              </div>
            ) : null}

            {flow === "card" && !finished && !showCard && status !== "pendente" && status !== "em_analise" ? (
              <p className="mt-3 text-[13px] leading-5 text-mk-soft">
                Pagamento com cartão indisponível para este pedido agora. Fale com a loja pelo WhatsApp.
              </p>
            ) : null}

            {flow && !paymentsConfigured && activePending && !pixData ? (
              <p className="mt-3 rounded-[4px] border border-mk-line bg-mk-ground/40 px-3 py-2.5 text-[13px] leading-5 text-mk-soft">
                O pagamento online está temporariamente indisponível. Fale com a loja pelo WhatsApp para concluir.
              </p>
            ) : null}

            {showPoller ? (
              <PaymentStatusPoller orderId={order.id} token={orderToken} initialStatus={status} />
            ) : null}

            {activePending && flow === "checkout_pro" ? (
              <p className="mt-3 flex items-start gap-2 text-[12px] leading-4 text-mk-soft">
                <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-cobalt-700" aria-hidden="true" />
                Ambiente seguro do Mercado Pago. A confirmação é feita diretamente pela API oficial, sem depender de você
                enviar comprovante.
              </p>
            ) : null}
          </section>

          <section className={`${PANEL} p-4 sm:p-6`}>
            <h2 className="text-[18px] font-semibold leading-6 text-mk-ink">Itens do pedido</h2>
            <ul className="mt-3 divide-y divide-mk-line border-y border-mk-line" aria-label="Itens do pedido">
              {order.items.map((item) => (
                <li key={`${item.productId}-${item.variant}`} className="flex items-start justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="text-[14px] leading-[18px] text-mk-ink">
                      <span className="tabular-nums font-semibold">{item.quantity}×</span> {item.name}
                    </p>
                    <p className="text-[13px] text-mk-soft">
                      {item.variant} · <span className="tabular-nums">{formatBRL(item.unitPrice)} cada</span>
                    </p>
                  </div>
                  <span className="shrink-0 text-[14px] font-semibold tabular-nums text-mk-ink">
                    {formatBRL(item.lineTotal)}
                  </span>
                </li>
              ))}
            </ul>

            <dl className="tabular-nums mt-3 space-y-1.5 text-[14px]">
              <div className="flex justify-between">
                <dt className="text-mk-soft">Produtos ({pieces} {pieces === 1 ? "peça" : "peças"})</dt>
                <dd className="text-mk-ink">{formatBRL(order.subtotal)}</dd>
              </div>
              {order.couponCode ? (
                <div className="flex justify-between">
                  <dt className="flex items-center gap-1.5 text-mk-soft">
                    <Tag className="h-3.5 w-3.5" aria-hidden="true" />
                    Cupom {order.couponCode}
                  </dt>
                  <dd className="font-semibold text-mk-deal">-{formatBRL(order.discount)}</dd>
                </div>
              ) : null}
              <div className="flex justify-between">
                <dt className="text-mk-soft">Entrega</dt>
                <dd className="text-right text-mk-ink">
                  {order.fulfillment === "retirada" ? (
                    <span className="font-semibold text-mk-deal">Retirada na loja</span>
                  ) : (
                    "Combinada com a loja"
                  )}
                </dd>
              </div>
              <div className="flex items-baseline justify-between border-t border-mk-line pt-2.5">
                <dt className="text-[16px] font-semibold text-mk-ink">Total</dt>
                <dd className="text-[22px] font-semibold text-mk-ink">{formatBRL(order.total)}</dd>
              </div>
            </dl>
            {flow && order.fulfillment !== "retirada" ? (
              <p className="mt-2 rounded-[4px] bg-mk-ground/60 px-3 py-2 text-[12px] leading-4 text-mk-soft">
                O pagamento online cobre os produtos. O frete é combinado com a loja pelo WhatsApp.
              </p>
            ) : null}
          </section>
        </div>

        <aside className="space-y-3">
          <section className={`${PANEL} p-4 sm:p-6`}>
            <h2 className="text-[18px] font-semibold leading-6 text-mk-ink">Dados do pedido</h2>
            <dl className="mt-3 space-y-2 text-[13px] leading-5">
              <div>
                <dt className="text-mk-soft">Cliente</dt>
                <dd className="font-semibold text-mk-ink">{order.customerName}</dd>
              </div>
              <div>
                <dt className="text-mk-soft">WhatsApp</dt>
                <dd className="text-mk-ink">{order.customerPhone}</dd>
              </div>
              {order.customerEmail ? (
                <div>
                  <dt className="text-mk-soft">E-mail</dt>
                  <dd className="break-all text-mk-ink">{order.customerEmail}</dd>
                </div>
              ) : null}
              <div>
                <dt className="text-mk-soft">Entrega</dt>
                <dd className="text-mk-ink">{FULFILLMENT_LABEL[order.fulfillment]}</dd>
                {order.city ? <dd className="text-mk-soft">{order.city}</dd> : null}
                {order.address ? <dd className="text-mk-soft">{order.address}</dd> : null}
              </div>
              <div>
                <dt className="text-mk-soft">Pagamento</dt>
                <dd className="text-mk-ink">
                  {methodLabel}
                  {status ? (
                    <span className={`ml-1.5 inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold ${BADGE_STYLE[status] ?? "bg-[#eef3fb] text-mk-soft"}`}>
                      {PAYMENT_STATUS_LABEL[status]}
                    </span>
                  ) : null}
                </dd>
                {order.mpPaymentId ? (
                  <dd className="mt-0.5 font-mono text-[11px] text-mk-soft">Pagamento MP #{order.mpPaymentId}</dd>
                ) : null}
              </div>
              {order.notes ? (
                <div>
                  <dt className="text-mk-soft">Observações</dt>
                  <dd className="text-mk-ink">{order.notes}</dd>
                </div>
              ) : null}
            </dl>

            <a
              href={helpUrl}
              target="_blank"
              rel="noreferrer"
              className="mt-4 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-[4px] bg-whatsapp px-4 text-[14px] font-semibold text-white transition-colors hover:bg-whatsapp-dark"
            >
              <MessageCircle className="h-4 w-4" aria-hidden="true" />
              Falar com a loja no WhatsApp
            </a>
            <p className="mt-2 text-center text-[12px] text-mk-soft">{store.whatsappDisplay}</p>
          </section>

          <section className="rounded-[18px] border border-dashed border-cobalt-200 bg-cobalt-50/60 p-4">
            <p className="text-[13px] font-semibold text-mk-ink">Guarde este link</p>
            <p className="mt-1 text-[12px] leading-4 text-mk-soft">
              Esta página é o comprovante de acompanhamento do pedido. Não compartilhe o endereço com outras pessoas.
            </p>
          </section>
        </aside>
      </div>
    </div>
  );
}
