"use client";

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  Loader2,
  Lock,
  MessageCircle,
  Minus,
  Plus,
  QrCode,
  ShieldCheck,
  ShoppingBag,
  Tag,
  X,
} from "lucide-react";
import { DeliveryFields, deliveryAddress, useDelivery } from "@/components/layout/Delivery";
import { callApi } from "@/components/account/api";
import { useCustomer, type ClientCustomer } from "@/components/account/CustomerProvider";
import { MinOrderCloser } from "@/components/cart/CartBoosters";
import { useCart } from "@/components/cart/CartProvider";
import { UnavailableNotice } from "@/components/cart/UnavailableNotice";
import { useCatalog } from "@/components/catalog/CatalogProvider";
import { useShopper } from "@/components/shopper/ShopperProvider";
import { Price } from "@/components/ui/Price";
import { TesseraMeter } from "@/components/ui/TesseraMeter";
import { withBasePath } from "@/lib/assets";
import { formatBRL } from "@/lib/catalog";
import type { CustomerAddress } from "@/lib/customer-addresses";
import { addressLines, addressTitle, formatPhone } from "@/lib/customer-ui";
import { normalizePhone } from "@/lib/phone";
import { applyPromo, type PromoResult } from "@/lib/promo";
import {
  buildOrderSummaryText,
  buildWhatsAppUrl,
  type PaymentPreference,
} from "@/lib/whatsapp";

const PANEL = "premium-checkout bg-white rounded-[22px]";
const FIELD =
  "mt-1.5 h-12 w-full rounded-[4px] border border-mk-soft/80 bg-white px-3.5 text-[16px] text-mk-ink placeholder:text-mk-soft focus:border-cobalt-700 focus:outline-none focus:ring-1 focus:ring-cobalt-700";
const LABEL = "block text-[14px] font-semibold text-mk-ink";
const CHOICE =
  "flex cursor-pointer items-start gap-3 rounded-[4px] border border-mk-soft/50 bg-white p-3 transition-colors hover:border-cobalt-700 has-[:checked]:border-cobalt-700 has-[:checked]:bg-cobalt-50 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-cobalt-700";
const METHOD_CHOICE =
  "flex cursor-pointer flex-col gap-0.5 rounded-[4px] border border-mk-soft/50 bg-white px-3 py-2.5 text-left transition-colors hover:border-cobalt-700 has-[:checked]:border-cobalt-700 has-[:checked]:bg-cobalt-50 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-cobalt-700";

const PAYMENTS: PaymentPreference[] = ["Pix", "Cartão", "Dinheiro", "A combinar"];
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type PayMode = "online" | "whatsapp";
type OnlineMethod = "checkout_pro" | "pix" | "card";
const ONLINE_METHOD_TO_MODE: Record<OnlineMethod, "mercadopago" | "pix" | "card"> = {
  checkout_pro: "mercadopago",
  pix: "pix",
  card: "card",
};

/** Caixa de cupom: o resultado vem calculado de fora, a caixa só coleta o código e mostra o estado. */
function CouponBox({ result, onApply, onRemove }: { result: PromoResult; onApply: (code: string) => void; onRemove: () => void }) {
  const [draft, setDraft] = useState("");

  if (result.status === "applied") {
    return (
      <div className="mt-3 flex items-center gap-2.5 rounded-[4px] border border-mk-deal/30 bg-mk-deal/[0.06] px-3 py-2.5">
        <Tag className="h-4 w-4 shrink-0 text-mk-deal" aria-hidden="true" />
        <p className="min-w-0 flex-1 text-[14px] leading-5 text-mk-ink" role="status">
          <strong className="font-semibold">{result.promo.code}</strong> aplicado
          <span className="block text-[13px] text-mk-soft">{result.promo.label}</span>
        </p>
        <button
          type="button"
          onClick={onRemove}
          aria-label={`Remover cupom ${result.promo.code}`}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-mk-soft transition-colors hover:bg-white hover:text-mk-ink"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    );
  }

  const message =
    result.status === "unknown"
      ? "Cupom não encontrado. Confira o código."
      : result.status === "below-min"
        ? `Este cupom vale a partir de ${formatBRL(result.promo.minSubtotal ?? 0)}. Faltam ${formatBRL(result.missing)} em produtos.`
        : "";

  return (
    <form
      className="mt-3"
      onSubmit={(e) => {
        e.preventDefault();
        onApply(draft);
      }}
    >
      <label htmlFor="coupon" className="block text-[14px] font-semibold text-mk-ink">
        Cupom de desconto
      </label>
      <div className="mt-1.5 flex gap-2">
        <input
          id="coupon"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Digite o código"
          autoCapitalize="characters"
          autoComplete="off"
          spellCheck={false}
          aria-invalid={message ? true : undefined}
          aria-describedby={message ? "coupon-msg" : undefined}
          className="h-11 min-w-0 flex-1 rounded-[4px] border border-mk-soft/80 bg-white px-3 text-[16px] uppercase text-mk-ink placeholder:normal-case placeholder:text-mk-soft focus:border-cobalt-700 focus:outline-none focus:ring-1 focus:ring-cobalt-700"
        />
        <button
          type="submit"
          className="h-11 shrink-0 rounded-[4px] border border-cobalt-700 px-4 text-[14px] font-semibold text-cobalt-700 transition-colors hover:bg-mk-action-tint"
        >
          Aplicar
        </button>
      </div>
      {message ? (
        <p id="coupon-msg" role="status" className="mt-1.5 text-[13px] text-brick-600">
          {message}
        </p>
      ) : null}
    </form>
  );
}

function Panel({ title, children, className = "" }: { title: string; children: ReactNode; className?: string }) {
  return (
    <section className={`${PANEL} p-4 sm:p-6 ${className}`}>
      <h2 className="text-[18px] font-semibold leading-6 text-mk-ink">{title}</h2>
      {children}
    </section>
  );
}

export default function CheckoutPage() {
  const { customer } = useCustomer();
  return <Checkout key={customer?.id ?? "guest"} customer={customer} />;
}

function Checkout({ customer }: { customer: ClientCustomer | null }) {
  const router = useRouter();
  const { items, subtotal, totalUnits, updateQuantity, removeItem, clearCart, hydrated } = useCart();
  const { recordOrder } = useShopper();
  const { store, promos, delivery: deliverySettings, payments } = useCatalog();

  const [name, setName] = useState(customer?.name ?? "");
  const [phone, setPhone] = useState(formatPhone(customer?.phone ?? ""));
  const [editContact, setEditContact] = useState(false);
  const [addresses, setAddresses] = useState<CustomerAddress[]>([]);
  const [addressChoice, setAddressChoice] = useState<string | null>(null);
  const [email, setEmail] = useState(customer?.email ?? "");
  const [city, setCity] = useState("");
  const delivery = useDelivery();
  const fulfillment = delivery.value.method;
  const customerId = customer?.id;
  useEffect(() => {
    if (!customerId) return;
    let active = true;
    void callApi<{ addresses: CustomerAddress[] }>("/api/cliente/enderecos", { method: "GET" }).then((result) => {
      if (active && result.ok) setAddresses(result.data.addresses);
    });
    return () => { active = false; };
  }, [customerId]);

  const localCities = deliverySettings.cities.length ? deliverySettings.cities : [store.city.replace(/\/.*$/, "")];
  const addressOptions = fulfillment === "retirada" ? [] : addresses.filter((address) =>
    fulfillment === "envio" || (address.state === "SP" && localCities.some((city) =>
      city.localeCompare(address.city, "pt-BR", { sensitivity: "base" }) === 0,
    )),
  );
  const savedAddress = addressChoice === null && !delivery.value.street
    ? addressOptions.find((address) => address.isDefault) ?? addressOptions[0]
    : addressOptions.find((address) => address.id === addressChoice);
  const showContactForm = !customer || editContact || !normalizePhone(phone);
  const [payMode, setPayMode] = useState<PayMode>(payments.online ? "online" : "whatsapp");
  const [onlineMethod, setOnlineMethod] = useState<OnlineMethod>("checkout_pro");
  const [payment, setPayment] = useState<PaymentPreference>("Pix");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [redirecting, setRedirecting] = useState<string | null>(null);
  const [submittedSummary, setSubmittedSummary] = useState<string | null>(null);
  const [unregistered, setUnregistered] = useState(false);
  const [copied, setCopied] = useState(false);
  const [couponCode, setCouponCode] = useState("");
  const coupon = applyPromo(couponCode, subtotal, promos);
  const total = coupon.status === "applied" ? coupon.total : subtotal;

  const meetsMin = subtotal >= store.wholesaleMinOrder;
  const pieces = `${totalUnits} ${totalUnits === 1 ? "peça" : "peças"}`;
  const online = payments.online && payMode === "online";
  const availableMethod: OnlineMethod =
    onlineMethod === "card" && !payments.card ? "checkout_pro" : onlineMethod === "pix" && !payments.pix ? "checkout_pro" : onlineMethod;

  // O aviso com o botão do WhatsApp fica no topo; no celular o cliente está lá embaixo, no botão de enviar.
  const sentPanel = useRef<HTMLElement>(null);
  useEffect(() => {
    if (submittedSummary) sentPanel.current?.scrollIntoView({ block: "center" });
  }, [submittedSummary, unregistered]);

  /** Mesmo pedido enviado de novo só reabre o WhatsApp, sem registrar outra vez no painel. */
  const lastSent = useRef<{ key: string; url: string } | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    if (items.length === 0) {
      setError("Adicione pelo menos um produto antes de enviar o pedido.");
      return;
    }
    if (name.trim().length < 2) {
      setError("Informe seu nome ou o nome da sua loja para identificarmos o pedido.");
      document.getElementById("customer-name")?.focus();
      return;
    }
    if (!normalizePhone(phone)) {
      setError("Informe um WhatsApp válido com DDD (ex.: 12 99999-9999) para retorno.");
      document.getElementById("customer-phone")?.focus();
      return;
    }
    if (online && !EMAIL_PATTERN.test(email.trim())) {
      setError("Informe um e-mail válido para o pagamento online (usado no comprovante).");
      document.getElementById("customer-email")?.focus();
      return;
    }
    if (online && !meetsMin) {
      setError(
        `O pedido mínimo para pagamento online é ${formatBRL(store.wholesaleMinOrder)}. Complete o carrinho ou escolha pagar combinando pelo WhatsApp.`,
      );
      return;
    }

    if (!event.currentTarget.reportValidity()) return;
    setError("");

    const pickupCity = customer ? "" : city;
    const shippingAddress = savedAddress ? addressLines(savedAddress).join(", ") : deliveryAddress(delivery.value);
    const orderItems = items.map(({ productId, variant, quantity }) => ({ productId, variant, quantity }));
    const pricedItems = items.map(({ productId, variant, quantity, price }) => ({ productId, variant, quantity, price }));
    const orderPayload = {
      items: pricedItems,
      customer: {
        name,
        phone,
        ...(online ? { email: email.trim() } : {}),
        city: fulfillment === "retirada" ? pickupCity : savedAddress ? "" : delivery.value.city,
        address: savedAddress ? "" : shippingAddress,
      },
      ...(savedAddress ? { addressId: savedAddress.id } : {}),
      ...(customer ? { requireCustomer: true } : {}),
      fulfillment,
      payment,
      paymentMode: online ? ONLINE_METHOD_TO_MODE[availableMethod] : "whatsapp",
      notes,
      couponCode: coupon.status === "applied" ? coupon.promo.code : "",
      expectedTotal: Math.round(total * 100) / 100,
    };

    if (!online) {
      const summary = buildOrderSummaryText(
        store, items,
        { name, phone, city: fulfillment === "retirada" ? pickupCity : "", address: shippingAddress, fulfillment, payment, notes },
        coupon.status === "applied" ? { code: coupon.promo.code, discount: coupon.discount } : undefined,
        deliverySettings,
      );
      const whatsappUrl = buildWhatsAppUrl(summary, store);
      const key = JSON.stringify(orderPayload);
      if (lastSent.current?.key === key) {
        window.open(lastSent.current.url, "_blank", "noopener,noreferrer");
        return;
      }
      // A janela abre já no toque (depois da espera o navegador bloquearia) e só vai para o WhatsApp
      // quando a loja confirmou itens e preços: a mensagem e o painel mostram sempre o mesmo pedido.
      const whatsapp = window.open("about:blank", "_blank");
      if (whatsapp) whatsapp.opener = null;
      setSubmitting(true);
      const result = await callApi("/api/orders", { body: orderPayload, timeoutMs: 10_000 });
      setSubmitting(false);
      // Sem conexão com a loja, a venda não pode parar: o WhatsApp abre e a tela avisa que faltou o registro.
      const offline = !result.ok && (result.status === 0 || result.status === 429 || result.status >= 500);
      if (!result.ok && !offline) {
        whatsapp?.close();
        setError(result.error);
        if (result.status === 409) router.refresh();
        return;
      }
      if (whatsapp && !whatsapp.closed) whatsapp.location.replace(whatsappUrl);
      if (result.ok) lastSent.current = { key, url: whatsappUrl };
      setUnregistered(offline);
      setSubmittedSummary(summary);
      recordOrder(orderItems);
      return;
    }

    setSubmitting(true);
    const result = await callApi<{ redirectUrl?: string }>("/api/orders", { body: orderPayload });
    if (!result.ok || !result.data.redirectUrl) {
      setError(result.ok ? "Não foi possível iniciar o pagamento. Tente novamente." : result.error);
      setSubmitting(false);
      if (!result.ok && result.status === 409) router.refresh();
      return;
    }
    setRedirecting(result.data.redirectUrl);
    clearCart();
    recordOrder(orderItems);
    window.location.assign(result.data.redirectUrl);
  }

  async function handleCopy() {
    if (!submittedSummary) return;
    try {
      await navigator.clipboard.writeText(submittedSummary);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // A área de transferência é bloqueada fora de contexto seguro (http sem localhost).
    }
  }

  if (!hydrated) {
    return (
      <div className="mx-auto max-w-[80rem] px-4 py-8 sm:px-8">
        <div className="h-40 animate-pulse rounded-[6px] bg-white/70" />
      </div>
    );
  }

  if (redirecting) {
    return (
      <div className="mx-auto max-w-[80rem] px-4 py-8 sm:px-8">
        <div className={`${PANEL} mx-auto max-w-lg px-6 py-10 text-center`}>
          <Loader2 className="mx-auto h-8 w-8 animate-spin text-cobalt-700" aria-hidden="true" />
          <h1 className="mt-4 text-[22px] font-semibold text-mk-ink">Encaminhando para o pagamento…</h1>
          <p className="mt-2 text-[14px] text-mk-soft">
            Estamos abrindo a etapa segura de pagamento do seu pedido. Se a página não abrir sozinha, use o botão abaixo.
          </p>
          <a
            href={redirecting}
            className="mt-6 inline-flex h-12 items-center rounded-[4px] bg-cobalt-700 px-6 text-[15px] font-semibold text-white transition-colors hover:bg-cobalt-800"
          >
            Continuar para o pagamento
          </a>
        </div>
      </div>
    );
  }

  if (items.length === 0 && !submittedSummary) {
    return (
      <div className="mx-auto max-w-[80rem] py-6 sm:px-8 sm:py-12">
        <div className={`${PANEL} mx-auto max-w-lg px-6 py-10 text-center`}>
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-mk-action-tint text-cobalt-700">
            <ShoppingBag className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="mt-4 text-[22px] font-semibold text-mk-ink">Seu carrinho está vazio</h1>
          <p className="mt-2 text-[14px] text-mk-soft">
            Escolha os itens no catálogo para gerar o pedido pronto no WhatsApp da loja.
          </p>
          <Link
            href="/catalogo"
            className="mt-6 inline-flex h-12 items-center rounded-[4px] bg-cobalt-700 px-6 text-[15px] font-semibold text-white transition-colors hover:bg-cobalt-800"
          >
            Ir para o catálogo
          </Link>
        </div>
        <UnavailableNotice className="mx-auto mt-3 max-w-lg" />
        <MinOrderCloser className="mx-auto mt-3 max-w-lg sm:rounded-[6px]" />
      </div>
    );
  }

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
        <h1 className="mt-1 text-[22px] font-semibold leading-7 text-mk-ink sm:text-[24px]">Finalizar pedido</h1>
        {payments.online ? (
          <p className="mt-1 max-w-2xl text-[14px] text-mk-soft">
            Pague online pelo <strong className="font-semibold text-mk-ink">Mercado Pago</strong> — Pix, cartão ou boleto — ou
            combine o pagamento pelo WhatsApp com a loja.
          </p>
        ) : (
          <p className="mt-1 max-w-2xl text-[14px] text-mk-soft">
            Sem cobrança online. A lista vai pronta para o WhatsApp{" "}
            <strong className="tabular-nums font-semibold text-mk-ink">{store.whatsappDisplay}</strong>, que confirma estoque e
            pagamento.
          </p>
        )}
      </div>

      {submittedSummary ? (
        <section ref={sentPanel} className={`${PANEL} mt-4 border-t-4 border-mk-deal p-4 sm:p-6`} aria-live="polite">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-mk-deal" aria-hidden="true" />
            <div>
              <h2 className="text-[18px] font-semibold text-mk-ink">Pedido pronto para envio no WhatsApp</h2>
              <p className="mt-1 text-[14px] text-mk-soft">
                Se o WhatsApp não abriu no seu aparelho, toque no botão abaixo ou copie o resumo para colar na conversa.
              </p>
              {unregistered ? (
                <p role="alert" className="mt-2 text-[14px] font-semibold text-brick-600">
                  Não conseguimos confirmar o registro do pedido no site. Confira se a mensagem foi enviada no WhatsApp: é por ela que a loja vai te atender.
                </p>
              ) : null}
            </div>
          </div>

          <pre className="mt-4 max-h-72 overflow-y-auto whitespace-pre-wrap rounded-[4px] border border-mk-line bg-mk-ground/50 p-4 font-mono text-[12px] leading-relaxed text-mk-ink">
            {submittedSummary}
          </pre>

          <div className="mt-4 flex flex-wrap gap-2">
            <a
              href={buildWhatsAppUrl(submittedSummary, store)}
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-12 items-center gap-2 rounded-[4px] bg-whatsapp px-5 text-[15px] font-semibold text-white transition-colors hover:bg-whatsapp-dark"
            >
              <MessageCircle className="h-5 w-5" aria-hidden="true" />
              Abrir WhatsApp agora
            </a>
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex h-12 items-center gap-2 rounded-[4px] bg-mk-action-tint px-4 text-[15px] font-semibold text-cobalt-700 transition-colors hover:bg-cobalt-100"
            >
              {copied ? <Check className="h-4 w-4" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
              {copied ? "Resumo copiado" : "Copiar resumo"}
            </button>
            <button
              type="button"
              onClick={() => {
                clearCart();
                lastSent.current = null;
                setSubmittedSummary(null);
              }}
              className="inline-flex h-12 items-center rounded-[4px] px-3 text-[14px] font-semibold text-cobalt-700 hover:underline"
            >
              Limpar carrinho e fazer novo pedido
            </button>
          </div>
        </section>
      ) : null}

      <div className="mt-4 grid gap-3 lg:grid-cols-[minmax(0,1fr)_24rem] lg:items-start lg:gap-4">
        <div className="space-y-3">
          <form id="checkout-form" onSubmit={handleSubmit} noValidate className="space-y-3">
            <Panel title="Seus dados">
              {showContactForm ? <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label htmlFor="customer-name" className={LABEL}>
                    Nome ou nome da loja <span className="font-normal text-mk-soft">(obrigatório)</span>
                  </label>
                  <input
                    id="customer-name"
                    name="name"
                    type="text"
                    required
                    maxLength={120}
                    autoComplete="name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Ex.: Maria Silva / Loja Central"
                    className={FIELD}
                  />
                </div>
                <div>
                  <label htmlFor="customer-phone" className={LABEL}>
                    WhatsApp com DDD <span className="font-normal text-mk-soft">(obrigatório)</span>
                  </label>
                  <input
                    id="customer-phone"
                    name="phone"
                    type="tel"
                    required
                    maxLength={30}
                    autoComplete="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="(12) 99999-9999"
                    className={FIELD}
                  />
                </div>
                {!customer && fulfillment === "retirada" && <div>
                  <label htmlFor="customer-city" className={LABEL}>
                    Cidade e bairro
                  </label>
                  <input
                    id="customer-city"
                    name="city"
                    type="text"
                    maxLength={120}
                    autoComplete="address-level2"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="Ex.: Aparecida, Centro"
                    className={FIELD}
                  />
                </div>}
                {customer && editContact && name.trim().length >= 2 && normalizePhone(phone) ? (
                  <button type="button" onClick={() => setEditContact(false)} className="min-h-11 justify-self-start text-sm font-semibold text-cobalt-700 underline">
                    Concluir edição
                  </button>
                ) : null}
              </div> : (
                <div className="mt-2 flex flex-wrap items-center justify-between gap-x-4">
                  <p className="break-words text-sm text-mk-ink"><strong>{name}</strong><br />{formatPhone(phone)}</p>
                  <button type="button" onClick={() => setEditContact(true)} className="min-h-11 text-sm font-semibold text-cobalt-700 underline">
                    Alterar dados do pedido
                  </button>
                </div>
              )}
            </Panel>

            <Panel title="Forma de entrega">
              <DeliveryFields
                {...delivery}
                useSavedAddress={Boolean(savedAddress)}
                addressPicker={customer ? (
                  <div className="mt-3 space-y-2">
                    {addressOptions.length ? (
                      <>
                        <label htmlFor="checkout-saved-address" className={LABEL}>Endereço de entrega</label>
                        <select id="checkout-saved-address" className={FIELD} value={savedAddress?.id ?? ""} onChange={(event) => setAddressChoice(event.target.value)}>
                          {addressOptions.map((address) => (
                            <option key={address.id} value={address.id}>{addressTitle(address)}{address.isDefault ? " (padrão)" : ""}</option>
                          ))}
                          <option value="">Digitar outro endereço</option>
                        </select>
                        {savedAddress ? <p className="text-sm text-mk-soft">{addressLines(savedAddress).join(" · ")}</p> : null}
                      </>
                    ) : null}
                    <Link href="/conta/enderecos" className="inline-flex min-h-11 items-center text-sm font-semibold text-cobalt-700 underline">
                      Gerenciar endereços salvos
                    </Link>
                  </div>
                ) : null}
              />
            </Panel>

            <Panel title="Pagamento">
              {payments.online ? (
                <fieldset className="mt-1">
                  <legend className="text-[14px] text-mk-soft">Escolha como quer pagar</legend>
                  <div className="mt-3 grid gap-2 sm:grid-cols-2">
                    <label className={CHOICE}>
                      <input
                        type="radio"
                        name="payMode"
                        value="online"
                        checked={payMode === "online"}
                        onChange={() => {
                          setPayMode("online");
                          setError("");
                        }}
                        className="sr-only"
                      />
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] bg-cobalt-100 text-cobalt-700">
                        <ShieldCheck className="h-5 w-5" aria-hidden="true" />
                      </span>
                      <span className="min-w-0">
                        <span className="block text-[14px] font-semibold text-mk-ink">Pagar online agora</span>
                        <span className="block text-[12px] leading-4 text-mk-soft">
                          Pix, cartão ou boleto pelo Mercado Pago. A loja é avisada na hora.
                        </span>
                      </span>
                    </label>
                    <label className={CHOICE}>
                      <input
                        type="radio"
                        name="payMode"
                        value="whatsapp"
                        checked={payMode === "whatsapp"}
                        onChange={() => {
                          setPayMode("whatsapp");
                          setError("");
                        }}
                        className="sr-only"
                      />
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] bg-mk-deal/[0.08] text-mk-deal">
                        <MessageCircle className="h-5 w-5" aria-hidden="true" />
                      </span>
                      <span className="min-w-0">
                        <span className="block text-[14px] font-semibold text-mk-ink">Combinar pelo WhatsApp</span>
                        <span className="block text-[12px] leading-4 text-mk-soft">
                          A loja confirma estoque, frete e pagamento na conversa.
                        </span>
                      </span>
                    </label>
                  </div>
                </fieldset>
              ) : null}

              {online ? (
                <>
                  <fieldset className="mt-4">
                    <legend className="text-[14px] font-semibold text-mk-ink">Forma de pagamento online</legend>
                    <div className={`mt-2 grid gap-2 ${payments.card ? "sm:grid-cols-3" : "sm:grid-cols-2"}`}>
                      <label className={METHOD_CHOICE}>
                        <input
                          type="radio"
                          name="onlineMethod"
                          value="checkout_pro"
                          checked={availableMethod === "checkout_pro"}
                          onChange={() => setOnlineMethod("checkout_pro")}
                          className="sr-only"
                        />
                        <span className="text-[14px] font-semibold text-mk-ink">Mercado Pago</span>
                        <span className="text-[12px] leading-4 text-mk-soft">Pix, cartão ou boleto na página segura</span>
                      </label>
                      {payments.pix ? (
                        <label className={METHOD_CHOICE}>
                          <input
                            type="radio"
                            name="onlineMethod"
                            value="pix"
                            checked={availableMethod === "pix"}
                            onChange={() => setOnlineMethod("pix")}
                            className="sr-only"
                          />
                          <span className="text-[14px] font-semibold text-mk-ink">Pix agora</span>
                          <span className="text-[12px] leading-4 text-mk-soft">QR Code gerado nesta loja</span>
                        </label>
                      ) : null}
                      {payments.card ? (
                        <label className={METHOD_CHOICE}>
                          <input
                            type="radio"
                            name="onlineMethod"
                            value="card"
                            checked={availableMethod === "card"}
                            onChange={() => setOnlineMethod("card")}
                            className="sr-only"
                          />
                          <span className="text-[14px] font-semibold text-mk-ink">Cartão agora</span>
                          <span className="text-[12px] leading-4 text-mk-soft">Crédito ou débito aqui no site</span>
                        </label>
                      ) : null}
                    </div>
                  </fieldset>

                  <div className="mt-4">
                    <label htmlFor="customer-email" className={LABEL}>
                      E-mail para o comprovante <span className="font-normal text-mk-soft">(obrigatório)</span>
                    </label>
                    <input
                      id="customer-email"
                      name="email"
                      type="email"
                      required
                      autoComplete="email"
                      inputMode="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="voce@email.com"
                      className={FIELD}
                    />
                    <p className="mt-1 text-[12px] leading-4 text-mk-soft">
                      O Mercado Pago usa o e-mail para o comprovante e a confirmação do pagamento.
                    </p>
                  </div>

                  <p className="mt-3 flex items-start gap-2 rounded-[4px] border border-mk-line bg-mk-ground/40 px-3 py-2.5 text-[13px] leading-5 text-mk-soft">
                    <Lock className="mt-0.5 h-4 w-4 shrink-0 text-cobalt-700" aria-hidden="true" />
                    <span>
                      Pagamento processado em ambiente seguro do Mercado Pago. O pedido fica registrado e você acompanha o
                      status nesta loja.
                    </span>
                  </p>
                </>
              ) : (
                <fieldset className="mt-1">
                  <legend className="text-[14px] text-mk-soft">Forma preferida, combinada no WhatsApp ou na loja</legend>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {PAYMENTS.map((opt) => (
                      <label
                        key={opt}
                        className="inline-flex min-h-11 items-center rounded-[4px] border border-mk-soft/50 bg-white px-4 text-[14px] font-medium text-mk-ink transition-colors hover:border-cobalt-700 has-[:checked]:border-cobalt-700 has-[:checked]:text-cobalt-700 has-[:checked]:shadow-[inset_0_0_0_1px_var(--color-cobalt-700)] has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-cobalt-700"
                      >
                        <input
                          type="radio"
                          name="payment"
                          value={opt}
                          checked={payment === opt}
                          onChange={() => setPayment(opt)}
                          className="sr-only"
                        />
                        {opt}
                      </label>
                    ))}
                  </div>
                </fieldset>
              )}

              <label htmlFor="customer-notes" className={`${LABEL} mt-5`}>
                Observações <span className="font-normal text-mk-soft">(modelos de celular, cores, horário de retirada)</span>
              </label>
              <textarea
                id="customer-notes"
                rows={3}
                maxLength={600}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Ex.: Nas películas 3D separar 5 para iPhone 14 e 5 para Samsung A55."
                className={`${FIELD} h-auto py-3`}
              />
            </Panel>
          </form>
          {meetsMin ? null : <MinOrderCloser className="sm:rounded-[6px]" />}
        </div>

        <aside aria-labelledby="resumo-titulo" className={`${PANEL} p-4 sm:p-6 lg:sticky lg:top-32`}>
          <h2 id="resumo-titulo" className="text-[18px] font-semibold leading-6 text-mk-ink">
            Resumo do pedido
          </h2>

          <UnavailableNotice className="mt-3" />
          <ul className="mt-3 divide-y divide-mk-line border-y border-mk-line" aria-label="Itens do pedido">
            {items.map((item) => (
              <li key={`${item.productId}-${item.variant}`} className="flex gap-3 py-3">
                <img
                  src={withBasePath(item.image)}
                  alt=""
                  width={56}
                  height={56}
                  className="h-14 w-14 shrink-0 rounded-[4px] border border-mk-line object-cover"
                />
                <div className="min-w-0 flex-1">
                  <p className="line-clamp-2 text-[14px] leading-[18px] text-mk-ink">{item.name}</p>
                  <p className="text-[13px] text-mk-soft">
                    {item.variant} · <span className="tabular-nums">{formatBRL(item.price)} cada</span>
                  </p>
                  <div className="mt-1.5 flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
                    <div className="flex items-center gap-1">
                      <div className="inline-flex items-stretch rounded-[4px] border border-mk-soft/50">
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.productId, item.variant, item.quantity - 1)}
                          aria-label={`Diminuir quantidade de ${item.name}`}
                          className="flex h-11 w-11 items-center justify-center rounded-l-[4px] text-cobalt-700 hover:bg-mk-action-tint"
                        >
                          <Minus className="h-4 w-4" aria-hidden="true" />
                        </button>
                        <span className="tabular-nums flex min-w-8 items-center justify-center text-[14px] font-semibold text-mk-ink">{item.quantity}</span>
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.productId, item.variant, item.quantity + 1)}
                          aria-label={`Aumentar quantidade de ${item.name}`}
                          className="flex h-11 w-11 items-center justify-center rounded-r-[4px] text-cobalt-700 hover:bg-mk-action-tint"
                        >
                          <Plus className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeItem(item.productId, item.variant)}
                        aria-label={`Excluir ${item.name}`}
                        className="inline-flex min-h-11 items-center px-2 text-[13px] font-semibold text-cobalt-700 hover:underline"
                      >
                        Excluir
                      </button>
                    </div>
                    <Price value={item.price * item.quantity} size="sm" />
                  </div>
                </div>
              </li>
            ))}
          </ul>

          <CouponBox result={coupon} onApply={setCouponCode} onRemove={() => setCouponCode("")} />

          <dl className="tabular-nums mt-3 space-y-1.5 text-[14px]">
            <div className="flex justify-between">
              <dt className="text-mk-soft">Produtos ({pieces})</dt>
              <dd className="text-mk-ink">{formatBRL(subtotal)}</dd>
            </div>
            {coupon.status === "applied" ? (
              <div className="flex justify-between">
                <dt className="text-mk-soft">Cupom {coupon.promo.code}</dt>
                <dd className="font-semibold text-mk-deal">-{formatBRL(coupon.discount)}</dd>
              </div>
            ) : null}
            <div className="flex justify-between">
              <dt className="text-mk-soft">Entrega</dt>
              <dd className="text-right text-mk-ink">
                {fulfillment === "retirada" ? <span className="font-semibold text-mk-deal">Retirada na loja</span> : "Combinada no WhatsApp"}
              </dd>
            </div>
            <div className="flex items-baseline justify-between border-t border-mk-line pt-2.5">
              <dt className="text-[16px] font-semibold text-mk-ink">Total estimado</dt>
              <dd className="text-[22px] font-semibold text-mk-ink">{formatBRL(total)}</dd>
            </div>
          </dl>

          {online && fulfillment !== "retirada" ? (
            <p className="mt-2 rounded-[4px] bg-mk-ground/60 px-3 py-2 text-[12px] leading-4 text-mk-soft">
              O valor do pagamento online é só dos produtos. O frete é combinado com a loja pelo WhatsApp.
            </p>
          ) : null}

          <div className="mt-3">
            <TesseraMeter subtotal={subtotal} />
            {meetsMin ? null : (
              <p className="mt-1 text-[13px] text-mk-soft">
                {online
                  ? `Para pagar online, complete o mínimo de ${formatBRL(store.wholesaleMinOrder)} ou escolha pagar pelo WhatsApp.`
                  : "Abaixo do mínimo você ainda pode enviar e consultar a condição."}
              </p>
            )}
          </div>

          {error ? (
            <p role="alert" className="mt-4 rounded-[4px] border-l-4 border-brick-600 bg-brick-50 px-3 py-2.5 text-[14px] font-semibold text-brick-600">
              {error}
            </p>
          ) : null}

          {online ? (
            <>
              <button
                type="submit"
                form="checkout-form"
                disabled={submitting}
                className="mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-[4px] bg-cobalt-700 px-4 text-[15px] font-semibold text-white transition-colors hover:bg-cobalt-800 active:bg-cobalt-800 disabled:cursor-wait disabled:opacity-70"
              >
                {submitting ? (
                  <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
                ) : availableMethod === "pix" ? (
                  <QrCode className="h-5 w-5" aria-hidden="true" />
                ) : (
                  <CreditCard className="h-5 w-5" aria-hidden="true" />
                )}
                {submitting
                  ? "Preparando pagamento..."
                  : availableMethod === "pix"
                    ? "Gerar Pix do pedido"
                    : availableMethod === "card"
                      ? "Continuar para pagar com cartão"
                      : "Ir para o pagamento seguro"}
              </button>
              <p className="mt-2 text-center text-[12px] text-mk-soft">
                Pagamento pelo Mercado Pago. O status é confirmado nesta loja.
              </p>
            </>
          ) : (
            <>
              <button
                type="submit"
                form="checkout-form"
                disabled={submitting}
                className="mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-[4px] bg-whatsapp px-4 text-[15px] font-semibold text-white transition-colors hover:bg-whatsapp-dark active:bg-whatsapp-dark"
              >
                <MessageCircle className="h-5 w-5" aria-hidden="true" />
                {submitting ? "Registrando pedido…" : "Enviar pedido no WhatsApp"}
              </button>
              <p className="mt-2 text-center text-[12px] text-mk-soft">Pix, cartão ou dinheiro, combinado com a loja.</p>
            </>
          )}
        </aside>
      </div>
    </div>
  );
}
