import Link from "next/link";
import {
  Clock,
  ExternalLink,
  Instagram,
  MapPin,
  MessageCircle,
  PackageCheck,
  ShoppingCart,
  Store,
} from "lucide-react";
import { STORE } from "@/data/store";
import { formatBRL } from "@/lib/catalog";
import { buildGeneralWhatsAppUrl } from "@/lib/whatsapp";

export function StoreLocationSection() {
  return (
    <section
      id="loja-fisica"
      aria-labelledby="como-comprar-heading"
      className="nv-section border-t border-[#dce4f0] bg-white"
    >
      <div className="nv-container">
        <div className="max-w-2xl">
          <h2
            id="como-comprar-heading"
            className="font-display text-3xl font-extrabold uppercase text-[#0b1f4b] sm:text-4xl"
          >
            Como funciona seu pedido no atacado
          </h2>
          <p className="mt-2 text-base leading-relaxed text-[#334155]">
            Sem cadastro demorado e sem taxas extras. Você monta sua lista aqui no site e fecha o
            pagamento direto com nossa equipe em Aparecida/SP.
          </p>
        </div>

        <ol className="mt-10 grid gap-8 border-y border-[#dce4f0] py-8 md:grid-cols-3">
          <li className="flex flex-col gap-2.5">
            <h3 className="flex items-center gap-2.5 text-lg font-bold text-[#0b1f4b]">
              <ShoppingCart className="h-5 w-5 shrink-0 text-[#164bb8]" aria-hidden="true" />
              <span>Monte seu carrinho no site</span>
            </h3>
            <p className="text-sm leading-relaxed text-[#475569]">
              Escolha modelos, cores e quantidades. O carrinho mostra o subtotal e o avanço para o
              mínimo de atacado ({formatBRL(STORE.wholesaleMinOrder)}).
            </p>
          </li>

          <li className="flex flex-col gap-2.5">
            <h3 className="flex items-center gap-2.5 text-lg font-bold text-[#0b1f4b]">
              <MessageCircle className="h-5 w-5 shrink-0 text-[#164bb8]" aria-hidden="true" />
              <span>Envie pronto no WhatsApp</span>
            </h3>
            <p className="text-sm leading-relaxed text-[#475569]">
              Ao finalizar, o site monta a lista completa com SKUs e valores e abre seu pedido direto
              no WhatsApp <span className="tabular-nums font-semibold text-[#0b1f4b]">{STORE.whatsappDisplay}</span>.
            </p>
          </li>

          <li className="flex flex-col gap-2.5">
            <h3 className="flex items-center gap-2.5 text-lg font-bold text-[#0b1f4b]">
              <PackageCheck className="h-5 w-5 shrink-0 text-[#164bb8]" aria-hidden="true" />
              <span>Retire na loja ou receba</span>
            </h3>
            <p className="text-sm leading-relaxed text-[#475569]">
              Confirmamos o estoque e combinamos a melhor opção: retirada no balcão em Aparecida,
              delivery regional ou despacho para sua cidade.
            </p>
          </li>
        </ol>

        {/* Bloco institucional da loja física em Aparecida */}
        <div className="nv-on-dark mt-12 grid items-center gap-8 rounded-2xl bg-[#0b1f4b] p-7 text-white sm:p-10 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-7">
            <div className="inline-flex items-center gap-2 text-sm font-bold text-[#e8c563]">
              <Store className="h-4.5 w-4.5" aria-hidden="true" />
              <span>Visite nossa loja física em Aparecida/SP</span>
            </div>
            <h3 className="font-display text-3xl font-extrabold uppercase leading-tight text-white sm:text-4xl">
              Vindo para Aparecida? Passe no Atacado Nardo e Vera
            </h3>
            <p className="max-w-xl text-sm leading-relaxed text-[#d7e5ff] sm:text-base">
              Estamos na {STORE.address} — próximo à Feira Livre e Av. Aristides de Andrade.
              Atendimento direto no balcão todos os dias da semana, incluindo domingo de manhã.
            </p>

            <div className="flex flex-wrap gap-3 pt-2">
              <a
                href={STORE.mapsUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-11 items-center gap-2 rounded-lg bg-[#f5c400] px-5 text-sm font-extrabold uppercase tracking-wide text-[#0b1f4b] transition hover:bg-[#e5b600]"
              >
                <MapPin className="h-4 w-4" aria-hidden="true" />
                Abrir no Google Maps
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
              <a
                href={buildGeneralWhatsAppUrl()}
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-11 items-center gap-2 rounded-lg bg-[#15803d] px-5 text-sm font-semibold text-white transition hover:bg-[#166534]"
              >
                <MessageCircle className="h-4 w-4" aria-hidden="true" />
                Falar no WhatsApp
              </a>
              <a
                href={STORE.instagramUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-11 items-center gap-2 rounded-lg border border-[#3d64b8] px-4 text-sm font-semibold text-white transition hover:border-[#e8c563] hover:text-[#e8c563]"
              >
                <Instagram className="h-4 w-4" aria-hidden="true" />
                {STORE.instagramHandle}
              </a>
            </div>
          </div>

          <div className="space-y-4 border-t border-[#203d7e] pt-6 text-sm lg:col-span-5 lg:border-l lg:border-t-0 lg:pl-8 lg:pt-0">
            <div className="flex items-start gap-3">
              <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-[#e8c563]" aria-hidden="true" />
              <div>
                <p className="font-bold text-white">Endereço</p>
                <p className="mt-0.5 text-[#d7e5ff]">{STORE.address}</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Clock className="mt-0.5 h-5 w-5 shrink-0 text-[#e8c563]" aria-hidden="true" />
              <div>
                <p className="font-bold text-white">Horário de funcionamento</p>
                <p className="mt-0.5 text-[#d7e5ff]">{STORE.hoursWeek}</p>
                <p className="text-[#d7e5ff]">{STORE.hoursSunday}</p>
              </div>
            </div>
            <div className="pt-2">
              <Link
                href="/catalogo"
                className="text-sm font-bold text-[#e8c563] underline decoration-[#e8c563]/60 transition hover:text-white"
              >
                Ver catálogo disponível antes de visitar →
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
