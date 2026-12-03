"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  MessageCircle,
  Minus,
  Plus,
  ShoppingBag,
  Store,
  Trash2,
  Truck,
} from "lucide-react";
import { useCart } from "@/components/cart/CartProvider";
import { STORE } from "@/data/store";
import { withBasePath } from "@/lib/assets";
import { formatBRL } from "@/lib/catalog";
import {
  buildOrderSummaryText,
  buildWhatsAppUrl,
  type FulfillmentMethod,
  type PaymentPreference,
} from "@/lib/whatsapp";

export default function CheckoutPage() {
  const { items, subtotal, totalUnits, updateQuantity, removeItem, clearCart, hydrated } =
    useCart();

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [city, setCity] = useState("");
  const [fulfillment, setFulfillment] = useState<FulfillmentMethod>("retirada");
  const [payment, setPayment] = useState<PaymentPreference>("Pix");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");
  const [submittedSummary, setSubmittedSummary] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const meetsMin = subtotal >= STORE.wholesaleMinOrder;
  const missingForMin = Math.max(0, STORE.wholesaleMinOrder - subtotal);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (items.length === 0) {
      setError("Adicione pelo menos um produto antes de enviar o pedido.");
      return;
    }
    if (!name.trim()) {
      setError("Informe seu nome ou o nome da sua loja para identificarmos o pedido.");
      return;
    }
    if (phone.replace(/\D/g, "").length < 10) {
      setError("Informe um WhatsApp válido com DDD (ex.: 12 99999-9999) para retorno.");
      return;
    }

    setError("");
    const summary = buildOrderSummaryText(items, {
      name,
      phone,
      city,
      fulfillment,
      payment,
      notes,
    });
    setSubmittedSummary(summary);
    window.open(buildWhatsAppUrl(summary), "_blank", "noopener,noreferrer");
  }

  async function handleCopy() {
    if (!submittedSummary) return;
    try {
      await navigator.clipboard.writeText(submittedSummary);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // Clipboard blocked in non-secure contexts
    }
  }

  if (!hydrated) {
    return (
      <div className="nv-container py-16">
        <div className="h-40 animate-pulse rounded-2xl bg-[#eef2f8]" />
      </div>
    );
  }

  if (items.length === 0 && !submittedSummary) {
    return (
      <div className="nv-container py-16">
        <div className="mx-auto max-w-lg rounded-2xl border border-[#dce4f0] bg-white p-10 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#e9f0fd] text-[#164bb8]">
            <ShoppingBag className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="mt-4 font-display text-3xl font-extrabold uppercase text-[#0b1f4b]">
            Seu carrinho está vazio
          </h1>
          <p className="mt-2 text-sm text-[#475569]">
            Escolha os itens no catálogo do Atacado Nardo e Vera para gerar seu pedido formatado no
            WhatsApp.
          </p>
          <Link
            href="/catalogo"
            className="mt-6 inline-flex h-11 items-center gap-2 rounded-lg bg-[#164bb8] px-6 text-sm font-bold text-white transition hover:bg-[#103a94]"
          >
            Ir para o catálogo
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="nv-container py-8 sm:py-12">
      <Link
        href="/catalogo"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#164bb8] transition hover:text-[#103a94]"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Voltar ao catálogo
      </Link>

      <div className="mt-4 border-b border-[#dce4f0] pb-6">
        <h1 className="font-display text-4xl font-extrabold uppercase text-[#0b1f4b] sm:text-5xl">
          Finalizar Pedido no WhatsApp
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-[#334155] sm:text-base">
          Preencha seus dados abaixo. Não há cobrança online: enviaremos sua lista pronta para o
          WhatsApp{" "}
          <strong className="tabular-nums text-[#0b1f4b]">{STORE.whatsappDisplay}</strong> confirmar
          estoque e pagamento.
        </p>
      </div>

      {submittedSummary ? (
        <div className="mt-8 rounded-2xl border-2 border-[#15803d] bg-white p-6 sm:p-8">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-[#15803d]" aria-hidden="true" />
            <div>
              <h2 className="font-display text-2xl font-extrabold uppercase text-[#0b1f4b]">
                Pedido pronto para envio no WhatsApp
              </h2>
              <p className="mt-1 text-sm text-[#334155]">
                Se o WhatsApp não abriu automaticamente no seu aparelho, clique no botão abaixo ou
                copie o resumo para colar na conversa.
              </p>
            </div>
          </div>

          <pre className="mt-5 max-h-72 overflow-y-auto whitespace-pre-wrap rounded-xl border border-[#dce4f0] bg-[#f8fafc] p-4 font-mono text-xs leading-relaxed text-[#0b1f4b]">
            {submittedSummary}
          </pre>

          <div className="mt-5 flex flex-wrap gap-3">
            <a
              href={buildWhatsAppUrl(submittedSummary)}
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-11 items-center gap-2 rounded-lg bg-[#15803d] px-5 text-sm font-bold text-white transition hover:bg-[#166534]"
            >
              <MessageCircle className="h-4 w-4" aria-hidden="true" />
              Abrir WhatsApp agora
            </a>
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex h-11 items-center gap-2 rounded-lg border border-[#c2d0e6] bg-white px-4 text-sm font-semibold text-[#0b1f4b] transition hover:bg-[#eef2f8]"
            >
              {copied ? (
                <>
                  <Check className="h-4 w-4 text-[#15803d]" aria-hidden="true" />
                  Resumo copiado
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4" aria-hidden="true" />
                  Copiar resumo
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                clearCart();
                setSubmittedSummary(null);
              }}
              className="inline-flex h-11 items-center rounded-lg px-4 text-sm font-semibold text-[#475569] transition hover:text-[#0b1f4b]"
            >
              Limpar carrinho e fazer novo pedido
            </button>
          </div>
        </div>
      ) : null}

      <div className="mt-8 grid gap-8 lg:grid-cols-12">
        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-6 lg:col-span-7" noValidate>
          <div className="rounded-2xl border border-[#dce4f0] bg-white p-6">
            <h2 className="font-display text-2xl font-bold uppercase text-[#0b1f4b]">
              Seus Dados
            </h2>

            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label htmlFor="customer-name" className="block text-sm font-semibold text-[#0b1f4b]">
                  Nome ou nome da loja *
                </label>
                <input
                  id="customer-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ex.: Maria Silva / Loja Central"
                  className="mt-1.5 h-11 w-full rounded-lg border border-[#c2d0e6] bg-[#f8fafc] px-3.5 text-sm text-[#0b1f4b] placeholder:text-[#475569] focus:border-[#164bb8] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="customer-phone" className="block text-sm font-semibold text-[#0b1f4b]">
                  WhatsApp com DDD *
                </label>
                <input
                  id="customer-phone"
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="(12) 99999-9999"
                  className="mt-1.5 h-11 w-full rounded-lg border border-[#c2d0e6] bg-[#f8fafc] px-3.5 text-sm text-[#0b1f4b] placeholder:text-[#475569] focus:border-[#164bb8] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="customer-city" className="block text-sm font-semibold text-[#0b1f4b]">
                  Cidade / Bairro
                </label>
                <input
                  id="customer-city"
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="Ex.: Aparecida - Centro"
                  className="mt-1.5 h-11 w-full rounded-lg border border-[#c2d0e6] bg-[#f8fafc] px-3.5 text-sm text-[#0b1f4b] placeholder:text-[#475569] focus:border-[#164bb8] focus:bg-white focus:outline-none"
                />
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-[#dce4f0] bg-white p-6">
            <h2 className="font-display text-2xl font-bold uppercase text-[#0b1f4b]">
              Retirada ou Entrega
            </h2>

            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              {[
                {
                  id: "retirada" as const,
                  title: "Retirar na Loja",
                  desc: "Rua Felipe Pedroso, 130 (Aparecida/SP)",
                  icon: Store,
                },
                {
                  id: "delivery" as const,
                  title: "Delivery Regional",
                  desc: "Aparecida e Guaratinguetá",
                  icon: Truck,
                },
                {
                  id: "envio" as const,
                  title: "Envio / Frete",
                  desc: "Outras cidades (consultar)",
                  icon: ShoppingBag,
                },
              ].map((option) => {
                const Icon = option.icon;
                const active = fulfillment === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => setFulfillment(option.id)}
                    className={`flex flex-col items-start rounded-xl border p-4 text-left transition ${
                      active
                        ? "border-[#164bb8] bg-[#e9f0fd] text-[#0b1f4b]"
                        : "border-[#c2d0e6] bg-white text-[#334155] hover:border-[#164bb8]"
                    }`}
                  >
                    <Icon
                      className={`h-5 w-5 ${active ? "text-[#164bb8]" : "text-[#475569]"}`}
                      aria-hidden="true"
                    />
                    <span className="mt-2.5 text-sm font-bold text-[#0b1f4b]">{option.title}</span>
                    <span className="mt-0.5 text-xs text-[#475569]">{option.desc}</span>
                  </button>
                );
              })}
            </div>

            <div className="mt-6">
              <p className="text-sm font-semibold text-[#0b1f4b]">
                Forma de pagamento preferida (combinada no WhatsApp)
              </p>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {(["Pix", "Cartão", "Dinheiro", "A combinar"] as PaymentPreference[]).map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setPayment(opt)}
                    className={`h-10 rounded-lg border px-4 text-sm font-semibold transition ${
                      payment === opt
                        ? "border-[#164bb8] bg-[#164bb8] text-white"
                        : "border-[#c2d0e6] bg-white text-[#0b1f4b] hover:border-[#164bb8]"
                    }`}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-6">
              <label htmlFor="customer-notes" className="block text-sm font-semibold text-[#0b1f4b]">
                Observações do pedido (modelos de celular, cores, horário de retirada)
              </label>
              <textarea
                id="customer-notes"
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Ex.: Nas películas 3D separar 5 para iPhone 14 e 5 para Samsung A55."
                className="mt-1.5 w-full rounded-lg border border-[#c2d0e6] bg-[#f8fafc] p-3.5 text-sm text-[#0b1f4b] placeholder:text-[#475569] focus:border-[#164bb8] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          {error ? (
            <div
              role="alert"
              className="rounded-xl border border-[#fecaca] bg-[#fef2f2] px-4 py-3 text-sm font-semibold text-[#991b1b]"
            >
              {error}
            </div>
          ) : null}

          <button
            type="submit"
            className="flex h-13 w-full items-center justify-center gap-2.5 rounded-xl bg-[#15803d] px-6 text-base font-extrabold uppercase tracking-wide text-white shadow-sm transition hover:bg-[#166534]"
          >
            <MessageCircle className="h-5 w-5" aria-hidden="true" />
            Enviar Pedido no WhatsApp ({formatBRL(subtotal)})
          </button>
        </form>

        {/* Order Summary */}
        <aside className="lg:col-span-5">
          <div className="sticky top-28 rounded-2xl border border-[#dce4f0] bg-white p-6">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl font-bold uppercase text-[#0b1f4b]">
                Resumo ({totalUnits} {totalUnits === 1 ? "peça" : "peças"})
              </h2>
            </div>

            <div
              className={`mt-4 rounded-xl border px-4 py-3 text-xs font-semibold ${
                meetsMin
                  ? "border-[#bbf7d0] bg-[#f0fdf4] text-[#166534]"
                  : "border-[#fde68a] bg-[#fbf5e4] text-[#8a6412]"
              }`}
            >
              {meetsMin
                ? `Mínimo de atacado (${formatBRL(STORE.wholesaleMinOrder)}) atingido.`
                : `Faltam ${formatBRL(missingForMin)} para atingir o mínimo de atacado (${formatBRL(STORE.wholesaleMinOrder)}). Você ainda pode enviar e consultar no WhatsApp.`}
            </div>

            <ul className="mt-4 divide-y divide-[#dce4f0]">
              {items.map((item) => (
                <li key={`${item.productId}-${item.variant}`} className="flex gap-3 py-3.5">
                  <img
                    src={withBasePath(item.image)}
                    alt={item.name}
                    className="h-16 w-16 shrink-0 rounded-lg border border-[#dce4f0] bg-[#f3f5f9] object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <p className="line-clamp-2 text-sm font-semibold leading-snug text-[#0b1f4b]">
                        {item.name}
                      </p>
                      <button
                        type="button"
                        onClick={() => removeItem(item.productId, item.variant)}
                        aria-label={`Remover ${item.name}`}
                        className="text-[#475569] transition hover:text-[#b91c1c]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                    <p className="text-xs text-[#475569]">{item.variant}</p>
                    <div className="mt-2 flex items-center justify-between">
                      <div className="inline-flex items-center rounded-md border border-[#c2d0e6]">
                        <button
                          type="button"
                          onClick={() =>
                            updateQuantity(item.productId, item.variant, item.quantity - 1)
                          }
                          aria-label="Diminuir quantidade"
                          className="flex h-7 w-7 items-center justify-center text-[#0b1f4b] hover:bg-[#eef2f8]"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="tabular-nums min-w-[2rem] text-center text-xs font-bold text-[#0b1f4b]">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            updateQuantity(item.productId, item.variant, item.quantity + 1)
                          }
                          aria-label="Aumentar quantidade"
                          className="flex h-7 w-7 items-center justify-center text-[#0b1f4b] hover:bg-[#eef2f8]"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>
                      <span className="tabular-nums text-sm font-bold text-[#0b1f4b]">
                        {formatBRL(item.price * item.quantity)}
                      </span>
                    </div>
                  </div>
                </li>
              ))}
            </ul>

            <div className="mt-4 border-t border-[#dce4f0] pt-4">
              <div className="flex items-baseline justify-between">
                <span className="text-sm font-semibold text-[#334155]">Total estimado</span>
                <span className="tabular-nums font-display text-3xl font-extrabold text-[#0b1f4b]">
                  {formatBRL(subtotal)}
                </span>
              </div>
              <p className="mt-1 text-xs text-[#475569]">
                Frete (se aplicável) e confirmação final de estoque serão informados no atendimento.
              </p>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
