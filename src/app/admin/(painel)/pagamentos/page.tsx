import { requireAdmin } from "@/lib/auth";
import {
  CheckCircle2,
  CreditCard,
  ExternalLink,
  KeyRound,
  QrCode,
  ShieldCheck,
  Webhook,
  XCircle,
} from "lucide-react";
import { PageHeader } from "@/components/admin/PageHeader";
import { CopyValue } from "@/components/admin/CopyValue";
import { SubmitButton, SuccessBanner } from "@/components/admin/FormParts";
import { paymentsSettingsAction, testPaymentsAction } from "@/app/admin/actions";
import { listPaymentEvents, readPayments } from "@/lib/db";
import { formatBRL } from "@/lib/catalog";
import {
  getMercadoPagoConfig,
  isMercadoPagoCardConfigured,
  isMercadoPagoConfigured,
  mercadoPagoMode,
} from "@/lib/payments/config";
import { describeMercadoPagoDetail } from "@/lib/payments/status";
import { siteUrlFromHeaders } from "@/lib/site-url";

export const dynamic = "force-dynamic";

const eventTime = new Intl.DateTimeFormat("pt-BR", {
  day: "2-digit",
  month: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  timeZone: "America/Sao_Paulo",
});

const OUTCOME_LABEL: Record<string, string> = {
  atualizado: "Atualizado",
  duplicado: "Duplicado",
  ignorado: "Ignorado",
  conflito: "Conflito",
  divergencia: "Divergência",
  erro: "Erro",
  "erro-consulta": "Erro na consulta",
  "pedido-nao-encontrado": "Pedido não encontrado",
  "assinatura-invalida": "Assinatura inválida",
};

const BAD_OUTCOMES = new Set(["conflito", "divergencia", "erro", "erro-consulta", "assinatura-invalida"]);
const WARN_OUTCOMES = new Set(["ignorado", "duplicado", "pedido-nao-encontrado"]);

function outcomeStyle(outcome: string): string {
  if (BAD_OUTCOMES.has(outcome)) return "bg-brick-50 text-brick-600";
  if (WARN_OUTCOMES.has(outcome)) return "bg-gold-300/25 text-gold-800";
  return "bg-mk-deal/[0.08] text-mk-deal";
}

function EnvRow({
  name,
  ok,
  note,
  required,
}: {
  name: string;
  ok: boolean;
  note: string;
  required: boolean;
}) {
  return (
    <li className="flex items-start justify-between gap-3 border-t border-mk-line py-2.5 first:border-t-0 first:pt-0">
      <div className="min-w-0">
        <p className="font-mono text-[12px] font-semibold text-mk-ink">{name}</p>
        <p className="mt-0.5 text-[12px] leading-4 text-mk-soft">{note}</p>
      </div>
      <span
        className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
          ok ? "bg-mk-deal/[0.08] text-mk-deal" : required ? "bg-brick-50 text-brick-600" : "bg-gold-300/25 text-gold-800"
        }`}
      >
        {ok ? <CheckCircle2 className="h-3 w-3" aria-hidden="true" /> : <XCircle className="h-3 w-3" aria-hidden="true" />}
        {ok ? "Configurado" : required ? "Ausente" : "Opcional ausente"}
      </span>
    </li>
  );
}

export default async function AdminPaymentsPage({
  searchParams,
}: {
  searchParams: Promise<{ salvo?: string; teste?: string; conta?: string; msg?: string }>;
}) {
  await requireAdmin();
  const { salvo, teste, conta, msg } = await searchParams;
  const config = getMercadoPagoConfig();
  const configured = isMercadoPagoConfigured(config);
  const cardReady = isMercadoPagoCardConfigured(config);
  const mode = mercadoPagoMode(config);
  const settings = readPayments();
  const webhookUrl = `${await siteUrlFromHeaders()}/api/payments/mercadopago/webhook`;
  const events = listPaymentEvents(20);

  const status = !configured
    ? { label: "Não configurado", style: "bg-[#eef3fb] text-mk-soft" }
    : mode === "test"
      ? { label: "Configurado — modo teste", style: "bg-gold-300/25 text-gold-800" }
      : { label: "Configurado", style: "bg-mk-deal/[0.08] text-mk-deal" };

  const features = [
    {
      title: "Checkout Pro (Pix, cartão ou boleto)",
      text: "Cliente paga na página segura do Mercado Pago e volta para o acompanhamento do pedido.",
      ok: configured,
      pending: "Configure o MERCADOPAGO_ACCESS_TOKEN.",
      Icon: CreditCard,
    },
    {
      title: "Pix transparente (QR Code nesta loja)",
      text: "O QR Code e o copia e cola aparecem na página do pedido, com confirmação automática.",
      ok: configured,
      pending: "Configure o MERCADOPAGO_ACCESS_TOKEN.",
      Icon: QrCode,
    },
    {
      title: "Cartão transparente (Brick)",
      text: "Formulário de cartão do Mercado Pago dentro da página do pedido, com parcelamento.",
      ok: cardReady,
      pending: "Configure também a MERCADOPAGO_PUBLIC_KEY.",
      Icon: ShieldCheck,
    },
    {
      title: "Webhook com assinatura validada",
      text: "Notificações conferidas por x-signature e reconciliadas com o valor e a referência do pedido.",
      ok: configured && config.webhookSecret.length > 0,
      pending: configured ? "Configure o MERCADOPAGO_WEBHOOK_SECRET." : "Configure o MERCADOPAGO_ACCESS_TOKEN.",
      Icon: Webhook,
    },
  ];

  const testError = teste === "erro" ? msg || "Não foi possível testar a conexão com o Mercado Pago." : undefined;

  return (
    <>
      <PageHeader
        title="Pagamentos"
        description="Conexão com o Mercado Pago, checkout online e histórico de notificações. As credenciais ficam no .env do servidor, nunca no banco."
      />

      <div className="mt-4 space-y-2">
        <SuccessBanner message={salvo ? "Configuração de pagamentos salva. O checkout já usa a nova opção." : undefined} />
        {teste === "ok" ? (
          <SuccessBanner
            message={`Conexão com o Mercado Pago funcionando! Conta: ${conta || "conectada"}${mode === "test" ? " (modo teste)" : ""}.`}
          />
        ) : null}
        {testError ? (
          <p role="alert" className="rounded-[12px] bg-brick-50 px-3 py-2.5 text-[13px] font-medium text-brick-600">
            {testError}
          </p>
        ) : null}
      </div>

      <div className="mt-5 grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="flex min-w-0 flex-col gap-4">
          <section className="rounded-[18px] border border-mk-line bg-white p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-cobalt-100 text-cobalt-700">
                  <CreditCard className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <h2 className="font-display text-[17px] font-bold text-mk-ink">Mercado Pago</h2>
                  <p className="text-[13px] leading-5 text-mk-soft">
                    {configured
                      ? `Credenciais lidas do ambiente do servidor${mode === "test" ? " — token de teste (TEST-)" : ""}.`
                      : "Adicione as credenciais no .env da VPS para ativar o pagamento online."}
                  </p>
                </div>
              </div>
              <span className={`rounded-full px-2.5 py-1 text-[12px] font-semibold ${status.style}`}>{status.label}</span>
            </div>

            <ul className="mt-4">
              <EnvRow
                name="MERCADOPAGO_ACCESS_TOKEN"
                ok={configured}
                required
                note="Obrigatório. Ativa Checkout Pro, Pix transparente, estornos e conciliação."
              />
              <EnvRow
                name="MERCADOPAGO_PUBLIC_KEY"
                ok={config.publicKey.length > 0}
                required={false}
                note="Opcional. Ativa o pagamento com cartão aqui no site (Brick)."
              />
              <EnvRow
                name="MERCADOPAGO_WEBHOOK_SECRET"
                ok={config.webhookSecret.length > 0}
                required={false}
                note="Recomendado. Valida a assinatura x-signature das notificações."
              />
            </ul>

            <div className="mt-4 rounded-[12px] border border-mk-line bg-[#f7f9fe] p-3">
              <p className="text-[12px] font-semibold text-mk-ink">URL de notificação (webhook) deste site</p>
              <div className="mt-2">
                <CopyValue value={webhookUrl} label="Copiar URL" />
              </div>
              <p className="mt-1.5 text-[12px] leading-4 text-mk-soft">
                Cadastre essa URL no Mercado Pago em <strong className="font-semibold text-mk-ink">Suas integrações → Webhooks</strong> e
                marque o evento <strong className="font-semibold text-mk-ink">Pagamentos</strong>.
              </p>
            </div>
          </section>

          <section className="rounded-[18px] border border-mk-line bg-white p-5">
            <h2 className="font-display text-[17px] font-bold text-mk-ink">Formas de pagamento online</h2>
            <p className="text-[13px] text-mk-soft">O que o checkout oferece conforme as credenciais configuradas.</p>
            <ul className="mt-4 flex flex-col gap-3">
              {features.map(({ title, text, ok, pending, Icon }) => (
                <li key={title} className="flex items-start gap-3">
                  <span
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] ${
                      ok ? "bg-cobalt-100 text-cobalt-700" : "bg-[#eef3fb] text-mk-soft"
                    }`}
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-2 text-[14px] font-semibold text-mk-ink">
                      {title}
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                          ok ? "bg-mk-deal/[0.08] text-mk-deal" : "bg-gold-300/25 text-gold-800"
                        }`}
                      >
                        {ok ? "Ativo" : "Pendente"}
                      </span>
                    </p>
                    <p className="mt-0.5 text-[12px] leading-4 text-mk-soft">{ok ? text : pending}</p>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        </div>

        <div className="flex min-w-0 flex-col gap-3">
          <section className="rounded-[18px] border border-mk-line bg-white p-5">
            <h2 className="flex items-center gap-2 font-display text-[17px] font-bold text-mk-ink">
              <KeyRound className="h-4 w-4 text-cobalt-700" aria-hidden="true" />
              Testar conexão
            </h2>
            <p className="mt-1 text-[13px] leading-5 text-mk-soft">
              Consulta a conta dona do Access Token no Mercado Pago. Use depois de atualizar o .env da VPS.
            </p>
            <form action={testPaymentsAction} className="mt-3">
              <SubmitButton className="w-full" pendingLabel="Testando...">
                Testar conexão com o Mercado Pago
              </SubmitButton>
            </form>
            {!configured ? (
              <p className="mt-2 text-[12px] leading-4 text-mk-soft">
                O teste fica disponível assim que o Access Token estiver no ambiente do servidor.
              </p>
            ) : null}
          </section>

          <section className="rounded-[18px] border border-dashed border-cobalt-200 bg-cobalt-50/60 p-4">
            <p className="text-[13px] font-semibold text-mk-ink">Como o status é confirmado</p>
            <ul className="mt-2 list-disc space-y-1 pl-4 text-[12px] leading-4 text-mk-soft">
              <li>O checkout cria o pedido e o pagamento no Mercado Pago com o valor recalculado no servidor.</li>
              <li>O webhook valida a assinatura, busca o pagamento na API oficial e concilia pelo pedido, valor e moeda (BRL).</li>
              <li>Ao abrir a página do pedido, a loja também consulta o Mercado Pago — o status aparece mesmo se o webhook atrasar.</li>
              <li>Só pedidos com pagamento aprovado entram no faturamento do dashboard.</li>
            </ul>
            <a
              href="/checkout"
              target="_blank"
              rel="noreferrer"
              className="mt-2 inline-flex min-h-8 items-center gap-1.5 text-[12px] font-semibold text-cobalt-700 hover:underline"
            >
              Abrir o checkout <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          </section>
        </div>
      </div>

      <section className="mt-4 rounded-[18px] border border-mk-line bg-white p-5">
        <h2 className="font-display text-[17px] font-bold text-mk-ink">Checkout online</h2>
        <p className="mt-1 text-[13px] leading-5 text-mk-soft">
          Quando ligado e com credenciais configuradas, o checkout oferece pagar online pelo Mercado Pago (Checkout Pro, Pix ou
          cartão) e mantém o envio do pedido pelo WhatsApp como alternativa. Desligado, só o WhatsApp fica disponível.
        </p>
        <form action={paymentsSettingsAction} className="mt-4">
          <label className="flex cursor-pointer items-start gap-3 rounded-[12px] border border-mk-line bg-[#f9fbff] p-3.5">
            <input
              type="checkbox"
              name="onlineEnabled"
              defaultChecked={settings.onlineEnabled}
              className="mt-0.5 h-4 w-4 shrink-0 accent-cobalt-700"
            />
            <span className="min-w-0">
              <span className="block text-[14px] font-semibold text-mk-ink">Aceitar pagamento online no checkout</span>
              <span className="mt-0.5 block text-[12px] leading-4 text-mk-soft">
                O checkout só exibe as opções online quando esta chave está ligada <strong>e</strong> o Access Token está presente
                no servidor. {configured ? "" : "As credenciais ainda não foram configuradas, então a loja continua só com o WhatsApp."}
              </span>
            </span>
          </label>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <SubmitButton>Salvar configuração</SubmitButton>
            <span className="text-[12px] text-mk-soft">
              Estado atual: <strong className="font-semibold text-mk-ink">{settings.onlineEnabled ? "ligado" : "desligado"}</strong>
              {" · "}
              <strong className="font-semibold text-mk-ink">
                {configured ? (settings.onlineEnabled ? "pagamento online ativo no site" : "oculto no site") : "sem credenciais"}
              </strong>
            </span>
          </div>
        </form>
      </section>

      <section className="mt-4 rounded-[18px] border border-mk-line bg-white p-5">
        <h2 className="font-display text-[17px] font-bold text-mk-ink">Como conectar a conta do cliente</h2>
        <ol className="mt-3 flex list-decimal flex-col gap-3 pl-5 text-[13px] leading-5 text-mk-ink">
          <li>
            No Mercado Pago Developers (<strong className="font-semibold">Suas integrações → sua aplicação → Credenciais</strong>),
            copie o <strong className="font-semibold">Access Token</strong> e a <strong className="font-semibold">Public Key</strong>{" "}
            do ambiente escolhido. Para testar sem movimentar dinheiro, use as credenciais do ambiente{" "}
            <strong className="font-semibold">Teste</strong> e pague com a conta de teste comprador e os cartões de teste do
            Mercado Pago (o token pode começar com <code className="rounded bg-[#f7f9fe] px-1 font-mono text-[12px]">TEST-</code>{" "}
            ou <code className="rounded bg-[#f7f9fe] px-1 font-mono text-[12px]">APP_USR-</code>, conforme o produto). Para receber
            de verdade, ative o ambiente <strong className="font-semibold">Produção</strong> (Credenciais → Produção → Ativar
            ambiente de produção, informando setor e site) e troque as duas chaves.
          </li>
          <li>
            Adicione as variáveis ao arquivo <code className="rounded bg-[#f7f9fe] px-1 font-mono text-[12px]">/opt/nardo-ecommerce/.env</code> da
            VPS:
            <pre className="mt-2 overflow-x-auto rounded-[10px] border border-mk-line bg-[#f7f9fe] p-3 font-mono text-[12px] leading-5 text-mk-ink">{`MERCADOPAGO_ACCESS_TOKEN=SEU_ACCESS_TOKEN
MERCADOPAGO_PUBLIC_KEY=SUA_PUBLIC_KEY
MERCADOPAGO_WEBHOOK_SECRET=SUA_ASSINATURA_SECRETA
SITE_URL=https://nardoevera.valemind.tech`}</pre>
          </li>
          <li>
            No painel do Mercado Pago, cadastre a URL de notificação copiada acima em{" "}
            <strong className="font-semibold">Suas integrações → Webhooks</strong>, marque o evento{" "}
            <strong className="font-semibold">Pagamentos</strong> e copie a{" "}
            <strong className="font-semibold">assinatura secreta</strong> para{" "}
            <code className="rounded bg-[#f7f9fe] px-1 font-mono text-[12px]">MERCADOPAGO_WEBHOOK_SECRET</code>. Sem o segredo o
            webhook continua sendo conferido na API do Mercado Pago, mas a origem deixa de ser validada por assinatura.
          </li>
          <li>
            Recarregue o container do app para ler o novo <code className="rounded bg-[#f7f9fe] px-1 font-mono text-[12px]">.env</code>{" "}
            (não precisa rebuildar a imagem nem mexer no banco):
            <pre className="mt-2 overflow-x-auto rounded-[10px] border border-mk-line bg-[#f7f9fe] p-3 font-mono text-[12px] leading-5 text-mk-ink">{`cd /opt/nardo-ecommerce
docker compose -p nardo-ecommerce up -d --force-recreate nardo-app`}</pre>
          </li>
          <li>
            Volte a esta página, clique em <strong className="font-semibold">Testar conexão</strong> e faça um pagamento de teste.
            O pedido aparece em <strong className="font-semibold">Pedidos</strong> com o status do Mercado Pago atualizado
            automaticamente.
          </li>
        </ol>
      </section>

      <section className="mt-4 rounded-[18px] border border-mk-line bg-white p-5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="font-display text-[17px] font-bold text-mk-ink">Notificações e eventos recentes</h2>
            <p className="text-[13px] text-mk-soft">
              Últimos eventos de pagamento recebidos e consultas feitas ao Mercado Pago. Ajuda a diagnosticar divergências e
              repetições.
            </p>
          </div>
          <span className="rounded-full bg-[#eef3fb] px-2.5 py-1 text-[12px] font-semibold text-mk-soft">
            {events.length} {events.length === 1 ? "evento" : "eventos"}
          </span>
        </div>

        {events.length === 0 ? (
          <p className="mt-4 rounded-[12px] border border-dashed border-mk-line px-4 py-6 text-center text-[13px] text-mk-soft">
            Nenhuma notificação recebida ainda. Os eventos aparecem aqui quando o Mercado Pago avisar sobre pagamentos, estornos ou
            quando houver uma divergência para conferir.
          </p>
        ) : (
          <ul className="mt-4 flex flex-col divide-y divide-mk-line">
            {events.map((event) => {
              const detail = describeMercadoPagoDetail(event.mpStatusDetail);
              return (
                <li key={event.id} className="py-3 first:pt-0 last:pb-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${outcomeStyle(event.outcome)}`}>
                      {OUTCOME_LABEL[event.outcome] ?? event.outcome}
                    </span>
                    <span className="text-[12px] text-mk-soft">{eventTime.format(new Date(event.receivedAt))}</span>
                    {event.orderId ? (
                      <span className="text-[12px] text-mk-soft">
                        Pedido <span className="font-mono font-semibold text-mk-ink">{event.orderId}</span>
                      </span>
                    ) : null}
                    {event.mpPaymentId ? (
                      <span className="text-[12px] text-mk-soft">
                        MP <span className="font-mono text-mk-ink">#{event.mpPaymentId}</span>
                      </span>
                    ) : null}
                    {event.mpStatus ? (
                      <span className="text-[12px] text-mk-soft">
                        {event.mpStatus}
                        {detail ? ` · ${detail}` : ""}
                      </span>
                    ) : null}
                    {event.amount !== null ? (
                      <span className="text-[12px] font-semibold tabular-nums text-mk-ink">{formatBRL(event.amount)}</span>
                    ) : null}
                    <span className="text-[11px] text-mk-soft">
                      {event.eventType === "webhook"
                        ? "webhook"
                        : event.eventType === "consulta"
                          ? "consulta ao abrir o pedido"
                          : event.eventType}
                    </span>
                  </div>
                  {event.message ? <p className="mt-1 text-[12px] leading-4 text-mk-soft">{event.message}</p> : null}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </>
  );
}
