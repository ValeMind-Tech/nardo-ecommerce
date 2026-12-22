import Link from "next/link";
import {
  ArrowDownRight,
  ArrowUpRight,
  Clock,
  CreditCard,
  Images,
  Info,
  LayoutGrid,
  Minus,
  Plus,
  Receipt,
  Settings,
  ShoppingBag,
  Sparkles,
  Ticket,
  TrendingUp,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { PageHeader } from "@/components/admin/PageHeader";
import { SalesChart } from "@/components/admin/SalesChart";
import {
  listCampaigns,
  listCategories,
  listProducts,
  listReels,
  readPayments,
  readSettings,
  readStorefront,
  salesReport,
  type OrderStatus,
  type PaymentStatus,
} from "@/lib/db";
import { formatBRL } from "@/lib/catalog";
import { isMercadoPagoConfigured } from "@/lib/payments/config";
import { PAYMENT_STATUS_LABEL } from "@/lib/payments/status";
import { discountPct } from "@/lib/recommend";
import { requireAdmin } from "@/lib/auth";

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

const TREND_STYLE = {
  up: "bg-mk-deal/[0.08] text-mk-deal",
  down: "bg-brick-50 text-brick-600",
  flat: "bg-[#eef3fb] text-mk-soft",
} as const;

const orderTime = new Intl.DateTimeFormat("pt-BR", {
  day: "2-digit",
  month: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "America/Sao_Paulo",
});

const PERIODS = [7, 14, 30] as const;
type Period = (typeof PERIODS)[number];

interface KpiCard {
  label: string;
  value: string;
  note: string;
  icon: LucideIcon;
  href: string;
  trend?: { text: string; tone: keyof typeof TREND_STYLE; icon: LucideIcon };
}

function periodHref(period: Period, metric: "receita" | "pedidos") {
  return `/admin?periodo=${period}&metrica=${metric}`;
}

export default async function AdminDashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ periodo?: string; metrica?: string }>;
}) {
  await requireAdmin();
  const { periodo, metrica } = await searchParams;
  const requested = Number(periodo);
  const period: Period = PERIODS.includes(requested as Period) ? (requested as Period) : 7;
  const metric = metrica === "pedidos" ? "orders" : "revenue";

  const products = listProducts();
  const categories = listCategories();
  const campaigns = listCampaigns();
  const reels = listReels();
  const { store, hours } = readSettings();
  const { dealProductId } = readStorefront();
  const report = salesReport(period);
  const paymentsConfigured = isMercadoPagoConfigured();
  const paymentsEnabled = paymentsConfigured && readPayments().onlineEnabled;

  const inStock = products.filter((product) => product.inStock);
  const offers = products.filter((product) => discountPct(product) > 0);
  const pinned = products.find((product) => product.id === dealProductId);
  const deal =
    pinned && pinned.inStock
      ? pinned
      : inStock.reduce<(typeof products)[number] | undefined>(
          (best, product) => (!best || discountPct(product) > discountPct(best) ? product : best),
          undefined,
        );
  const dealIsPinned = Boolean(deal && deal.id === dealProductId);

  const totalOrders = report.counts.novo + report.counts.concluido + report.counts.cancelado;
  const chartTotal = report.days.reduce(
    (sum, day) => ({ orders: sum.orders + day.orders, revenue: sum.revenue + day.revenue }),
    { orders: 0, revenue: 0 },
  );
  const maxQuantity = Math.max(1, ...report.topProducts.map((product) => product.quantity));

  const weekDiff =
    report.previousWeek.revenue > 0
      ? Math.round(((report.week.revenue - report.previousWeek.revenue) / report.previousWeek.revenue) * 100)
      : null;
  const weekTrend =
    weekDiff === null
      ? {
          text: "semana anterior sem vendas",
          tone: "flat" as const,
          icon: Minus,
        }
      : weekDiff > 0
        ? { text: `+${weekDiff}% vs semana anterior`, tone: "up" as const, icon: ArrowUpRight }
        : weekDiff < 0
          ? { text: `${weekDiff}% vs semana anterior`, tone: "down" as const, icon: ArrowDownRight }
          : { text: "igual à semana anterior", tone: "flat" as const, icon: Minus };

  const cards: KpiCard[] = [
    {
      label: "Vendas hoje",
      value: formatBRL(report.today.revenue),
      note: `${report.today.orders} ${report.today.orders === 1 ? "pedido" : "pedidos"} hoje`,
      icon: ShoppingBag,
      href: "/admin/pedidos",
    },
    {
      label: "Vendas na semana",
      value: formatBRL(report.week.revenue),
      note: `${report.week.orders} ${report.week.orders === 1 ? "pedido" : "pedidos"} nos últimos 7 dias`,
      icon: Wallet,
      href: "/admin/pedidos",
      trend: weekTrend,
    },
    {
      label: "Ticket médio",
      value: formatBRL(report.avgTicket),
      note: `${report.month.orders} pedidos em 30 dias`,
      icon: Receipt,
      href: "/admin/pedidos",
    },
    {
      label: "Pedidos em aberto",
      value: String(report.counts.novo),
      note: "aguardando confirmação",
      icon: Clock,
      href: "/admin/pedidos?status=novo",
    },
  ];

  const metricLabel = metric === "revenue" ? "Faturamento" : "Pedidos";

  return (
    <>
      <PageHeader
        title="Dashboard"
        description="Vendas, pedidos e o retrato da loja. Pedidos online só entram no faturamento quando o pagamento é aprovado."
        action={
          <div className="flex flex-wrap gap-2">
            <Link
              href="/admin/pedidos"
              className="inline-flex min-h-11 items-center gap-2 rounded-[12px] border border-mk-line bg-white px-4 text-[14px] font-semibold text-mk-ink transition-colors hover:bg-mk-action-tint"
            >
              <ShoppingBag className="h-4 w-4" aria-hidden="true" />
              Ver pedidos
            </Link>
            <Link
              href="/admin/produtos/novo"
              className="inline-flex min-h-11 items-center gap-2 rounded-[12px] bg-cobalt-700 px-4 text-[14px] font-semibold text-white transition-colors hover:bg-cobalt-800"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Cadastrar produto
            </Link>
          </div>
        }
      />

      {totalOrders === 0 ? (
        <div className="mt-4 flex items-start gap-3 rounded-[16px] border border-cobalt-200 bg-cobalt-50 px-4 py-3">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-cobalt-700" aria-hidden="true" />
          <p className="text-[13px] leading-5 text-mk-ink">
            Ainda não há vendas registradas. Cada pedido enviado pelo checkout entra aqui automaticamente, com itens,
            total e data.{" "}
            <Link href="/admin/pedidos" className="font-semibold text-cobalt-700 hover:underline">
              Ver pedidos
            </Link>
          </p>
        </div>
      ) : null}

      <ul className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {cards.map(({ label, value, note, icon: Icon, href, trend }) => (
          <li key={label}>
            <Link
              href={href}
              className="group flex h-full flex-col rounded-[18px] border border-mk-line bg-white p-3.5 transition-colors hover:border-cobalt-200 hover:bg-cobalt-50/40 sm:p-4"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-[12px] bg-cobalt-100 text-cobalt-700 sm:h-10 sm:w-10">
                <Icon className="h-5 w-5" aria-hidden="true" />
              </span>
              <span className="mt-2.5 font-display text-[21px] font-bold leading-none tabular-nums text-mk-ink sm:mt-3 sm:text-[26px]">
                {value}
              </span>
              <span className="mt-1 text-[12px] font-semibold leading-4 text-mk-ink sm:text-[13px]">{label}</span>
              <span className="text-[11px] leading-4 text-mk-soft sm:text-[12px]">{note}</span>
              {trend ? (
                <span
                  className={`mt-2 inline-flex w-fit items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold sm:text-[11px] ${TREND_STYLE[trend.tone]}`}
                >
                  <trend.icon className="h-3 w-3" aria-hidden="true" />
                  {trend.text}
                </span>
              ) : null}
              <span className="mt-auto inline-flex items-center gap-1 pt-2 text-[12px] font-semibold text-cobalt-700 opacity-0 transition-opacity group-hover:opacity-100">
                Abrir <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
              </span>
            </Link>
          </li>
        ))}
      </ul>

      <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="flex min-w-0 flex-col gap-4">
          <section className="rounded-[18px] border border-mk-line bg-white p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="font-display text-[17px] font-bold text-mk-ink">Evolução das vendas</h2>
                <p className="text-[13px] text-mk-soft">
                  Últimos {period} dias · {chartTotal.orders} {chartTotal.orders === 1 ? "pedido" : "pedidos"} ·{" "}
                  {formatBRL(chartTotal.revenue)}
                </p>
              </div>
              <div className="flex rounded-full border border-mk-line bg-[#f7f9fe] p-0.5" role="group" aria-label="Período do gráfico">
                {PERIODS.map((option) => {
                  const active = option === period;
                  return (
                    <Link
                      key={option}
                      href={periodHref(option, metric === "revenue" ? "receita" : "pedidos")}
                      aria-current={active ? "true" : undefined}
                      className={`inline-flex min-h-8 items-center rounded-full px-3 text-[12px] font-semibold transition-colors ${
                        active ? "bg-white text-mk-ink shadow-sm" : "text-mk-soft hover:text-mk-ink"
                      }`}
                    >
                      {option} dias
                    </Link>
                  );
                })}
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex rounded-full border border-mk-line p-0.5" role="group" aria-label="Métrica do gráfico">
                {(
                  [
                    { value: "receita", label: "Faturamento" },
                    { value: "pedidos", label: "Pedidos" },
                  ] as const
                ).map((option) => {
                  const active = (metric === "revenue" ? "receita" : "pedidos") === option.value;
                  return (
                    <Link
                      key={option.value}
                      href={periodHref(period, option.value)}
                      aria-current={active ? "true" : undefined}
                      className={`inline-flex min-h-8 items-center rounded-full px-3 text-[12px] font-semibold transition-colors ${
                        active ? "bg-cobalt-700 text-white" : "text-mk-soft hover:text-mk-ink"
                      }`}
                    >
                      {option.label}
                    </Link>
                  );
                })}
              </div>
              <Link href="/admin/pedidos" className="text-[13px] font-semibold text-cobalt-700 hover:underline">
                Ver pedidos
              </Link>
            </div>

            <div className="mt-4">
              <div className="sm:hidden">
                <SalesChart data={report.days} metric={metric} compact />
              </div>
              <div className="hidden sm:block">
                <SalesChart data={report.days} metric={metric} />
              </div>
            </div>

            <dl className="mt-4 grid grid-cols-3 gap-2 border-t border-mk-line pt-4">
              <div className="rounded-[12px] bg-[#f7f9fe] px-3 py-2.5">
                <dt className="text-[11px] text-mk-soft">Pedidos (30d)</dt>
                <dd className="text-[16px] font-bold tabular-nums text-mk-ink">{report.month.orders}</dd>
              </div>
              <div className="rounded-[12px] bg-[#f7f9fe] px-3 py-2.5">
                <dt className="text-[11px] text-mk-soft">Peças vendidas</dt>
                <dd className="text-[16px] font-bold tabular-nums text-mk-ink">{report.pieces}</dd>
              </div>
              <div className="rounded-[12px] bg-[#f7f9fe] px-3 py-2.5">
                <dt className="text-[11px] text-mk-soft">Clientes</dt>
                <dd className="text-[16px] font-bold tabular-nums text-mk-ink">{report.customers}</dd>
              </div>
            </dl>
          </section>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <section className="rounded-[18px] border border-mk-line bg-white p-5">
              <h2 className="flex items-center gap-2 font-display text-[17px] font-bold text-mk-ink">
                <TrendingUp className="h-4 w-4 text-cobalt-700" aria-hidden="true" />
                Mais vendidos
              </h2>
              <p className="text-[12px] text-mk-soft">Por quantidade, nos últimos 30 dias.</p>
              {report.topProducts.length === 0 ? (
                <p className="mt-4 text-[13px] leading-5 text-mk-soft">Ainda sem vendas registradas neste período.</p>
              ) : (
                <ul className="mt-4 flex flex-col gap-3">
                  {report.topProducts.map((product, index) => (
                    <li key={product.productId}>
                      <div className="flex items-baseline justify-between gap-3">
                        <p className="min-w-0 truncate text-[13px] font-medium text-mk-ink">
                          <span className="mr-1.5 text-[11px] font-semibold tabular-nums text-mk-soft">{index + 1}.</span>
                          {product.name}
                        </p>
                        <span className="shrink-0 text-[12px] font-semibold tabular-nums text-mk-soft">
                          {product.quantity} un.
                        </span>
                      </div>
                      <div className="mt-1 h-1 overflow-hidden rounded-full bg-[#eef3fb]">
                        <div
                          className="h-full rounded-full bg-cobalt-600"
                          style={{ width: `${Math.round((product.quantity / maxQuantity) * 100)}%` }}
                        />
                      </div>
                      <p className="mt-0.5 text-[11px] tabular-nums text-mk-soft">{formatBRL(product.revenue)}</p>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="rounded-[18px] border border-mk-line bg-white p-5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-[17px] font-bold text-mk-ink">Últimos pedidos</h2>
                <Link href="/admin/pedidos" className="text-[13px] font-semibold text-cobalt-700 hover:underline">
                  Ver todos
                </Link>
              </div>
              {report.recent.length === 0 ? (
                <p className="mt-4 text-[13px] leading-5 text-mk-soft">
                  Os pedidos enviados pelo checkout aparecem aqui, com o total do momento.
                </p>
              ) : (
                <ul className="mt-3 flex flex-col divide-y divide-mk-line">
                  {report.recent.map((order) => (
                    <li key={order.id} className="flex items-center gap-2 py-2.5">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13px] font-semibold text-mk-ink">{order.customerName}</p>
                        <p className="flex flex-wrap items-center gap-1.5 text-[11px] text-mk-soft">
                          {orderTime.format(new Date(order.createdAt))}
                          {order.paymentStatus ? (
                            <span
                              className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${PAYMENT_BADGE_STYLE[order.paymentStatus]}`}
                            >
                              {PAYMENT_STATUS_LABEL[order.paymentStatus]}
                            </span>
                          ) : null}
                        </p>
                      </div>
                      <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${STATUS_STYLE[order.status]}`}>
                        {STATUS_LABEL[order.status]}
                      </span>
                      <span className="shrink-0 text-[12px] font-semibold tabular-nums text-mk-ink">
                        {formatBRL(order.total)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </div>

        <div className="flex min-w-0 flex-col gap-4">
          <section className="rounded-[18px] border border-mk-line bg-white p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-[17px] font-bold text-mk-ink">Oferta do dia</h2>
              <Link href="/admin/vitrine" className="text-[12px] font-semibold text-cobalt-700 hover:underline">
                Vitrine
              </Link>
            </div>
            <p className="text-[12px] text-mk-soft">{dealIsPinned ? "Produto fixado na Vitrine." : "Automática: maior desconto."}</p>
            {deal ? (
              <div className="mt-3 flex items-center gap-3">
                <div className="h-16 w-16 shrink-0 overflow-hidden rounded-[12px] border border-mk-line bg-[#eef3fb]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={deal.image} alt="" className="h-full w-full object-cover" />
                </div>
                <div className="min-w-0">
                  <p className="truncate text-[13px] font-semibold text-mk-ink">{deal.name}</p>
                  <p className="text-[12px] text-mk-soft">
                    {formatBRL(deal.price)}
                    {discountPct(deal) > 0 ? ` · ${discountPct(deal)}% off` : ""}
                  </p>
                  <Link href={`/admin/produtos/${deal.id}`} className="mt-1 inline-block text-[12px] font-semibold text-cobalt-700 hover:underline">
                    Editar produto
                  </Link>
                </div>
              </div>
            ) : (
              <p className="mt-2 text-[13px] text-mk-soft">Nenhum produto em estoque para destacar.</p>
            )}
          </section>

          <section className="rounded-[18px] border border-mk-line bg-white p-5">
            <h2 className="font-display text-[17px] font-bold text-mk-ink">Loja</h2>
            <p className="mt-2 text-[14px] font-semibold text-mk-ink">{store.name}</p>
            <p className="text-[13px] leading-5 text-mk-soft">{store.address}</p>
            <p className="mt-2 text-[13px] text-mk-soft">
              Seg–Sáb {hours[1].open}h–{hours[1].close}h · Dom {hours[0].open}h–{hours[0].close}h
            </p>
            <p className="mt-1 text-[13px] text-mk-soft">Pedido mínimo: {formatBRL(store.wholesaleMinOrder)}</p>
            <p className="mt-1 text-[13px] text-mk-soft">
              Pagamento online:{" "}
              <strong className="font-semibold text-mk-ink">
                {paymentsEnabled ? "Mercado Pago ativo" : paymentsConfigured ? "desligado no checkout" : "não configurado"}
              </strong>
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1">
              <Link
                href="/admin/ajustes"
                className="inline-flex min-h-9 items-center gap-1.5 rounded-[10px] text-[13px] font-semibold text-cobalt-700 hover:underline"
              >
                <Settings className="h-3.5 w-3.5" aria-hidden="true" />
                Ajustar dados da loja
              </Link>
              <Link
                href="/admin/pagamentos"
                className="inline-flex min-h-9 items-center gap-1.5 rounded-[10px] text-[13px] font-semibold text-cobalt-700 hover:underline"
              >
                <CreditCard className="h-3.5 w-3.5" aria-hidden="true" />
                Pagamentos
              </Link>
            </div>
          </section>

          <section className="rounded-[18px] border border-mk-line bg-white p-5">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-[17px] font-bold text-mk-ink">Catálogo</h2>
              <Link href="/admin/vitrine" className="text-[12px] font-semibold text-cobalt-700 hover:underline">
                Vitrine
              </Link>
            </div>
            <ul className="mt-3 grid grid-cols-2 gap-2 text-[12px]">
              <li className="rounded-[10px] bg-[#f7f9fe] p-2.5">
                <span className="block text-[18px] font-bold tabular-nums text-mk-ink">{products.length}</span>
                <span className="text-mk-soft">produtos</span>
              </li>
              <li className="rounded-[10px] bg-[#f7f9fe] p-2.5">
                <span className="block text-[18px] font-bold tabular-nums text-mk-ink">{offers.length}</span>
                <span className="text-mk-soft">em oferta</span>
              </li>
              <li className="rounded-[10px] bg-[#f7f9fe] p-2.5">
                <span className="block text-[18px] font-bold tabular-nums text-mk-ink">{categories.length}</span>
                <span className="text-mk-soft">categorias</span>
              </li>
              <li className="rounded-[10px] bg-[#f7f9fe] p-2.5">
                <span className="block text-[18px] font-bold tabular-nums text-mk-ink">{campaigns.length}</span>
                <span className="text-mk-soft">campanhas</span>
              </li>
            </ul>
            <div className="mt-3 grid gap-2">
              <Link href="/admin/cupons" className="inline-flex min-h-9 items-center gap-2 rounded-[9px] px-2 text-[13px] font-semibold text-cobalt-700 hover:bg-cobalt-50">
                <Ticket className="h-3.5 w-3.5" aria-hidden="true" />
                Gerenciar cupons
              </Link>
              <Link href="/admin/campanhas" className="inline-flex min-h-9 items-center gap-2 rounded-[9px] px-2 text-[13px] font-semibold text-cobalt-700 hover:bg-cobalt-50">
                <Images className="h-3.5 w-3.5" aria-hidden="true" />
                Gerenciar campanhas
              </Link>
              <Link href="/admin/categorias" className="inline-flex min-h-9 items-center gap-2 rounded-[9px] px-2 text-[13px] font-semibold text-cobalt-700 hover:bg-cobalt-50">
                <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
                Gerenciar categorias
              </Link>
              <Link href="/admin/videos" className="inline-flex min-h-9 items-center gap-2 rounded-[9px] px-2 text-[13px] font-semibold text-cobalt-700 hover:bg-cobalt-50">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                {reels.length ? "Gerenciar vídeos" : "Enviar vídeos"}
              </Link>
            </div>
          </section>
        </div>
      </div>
    </>
  );
}
