import Link from "next/link";
import { ArrowRight, MessageCircle, ShieldCheck, Store, Truck } from "lucide-react";
import { STORE } from "@/data/store";
import { withBasePath } from "@/lib/assets";
import { formatBRL } from "@/lib/catalog";
import { buildGeneralWhatsAppUrl } from "@/lib/whatsapp";

export function HeroSection() {
  return (
    <section className="nv-on-dark relative overflow-hidden bg-[#0b1f4b] text-white">
      <div className="nv-container py-10 sm:py-12 lg:py-14">
        <div className="grid items-center gap-8 lg:grid-cols-12 lg:gap-10">
          <div className="lg:col-span-6">
            <h1 className="font-display text-balance text-4xl font-extrabold uppercase leading-[0.98] tracking-tight text-white sm:text-5xl lg:text-[3.75rem]">
              Preço de atacado direto de Aparecida para o seu negócio
            </h1>

            <p className="mt-4 max-w-xl text-base leading-relaxed text-[#d7e5ff] sm:text-lg">
              Capas personalizadas, eletrônicos, perfumes árabes, Bebê Reborn, make e ferramentas
              com reposição semanal. Monte seu carrinho aqui e finalize o pedido direto no nosso
              WhatsApp.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Link
                href="/catalogo"
                className="inline-flex h-12 items-center gap-2 rounded-lg bg-[#f5c400] px-6 text-sm font-extrabold uppercase tracking-wide text-[#0b1f4b] shadow-sm transition hover:bg-[#e5b600]"
              >
                Explorar catálogo
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <a
                href={buildGeneralWhatsAppUrl()}
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-12 items-center gap-2 rounded-lg border border-[#3d64b8] bg-[#132c66] px-5 text-sm font-semibold text-white transition hover:border-[#e8c563] hover:bg-[#1a3a82]"
              >
                <MessageCircle className="h-4 w-4 text-[#e8c563]" aria-hidden="true" />
                Atendimento WhatsApp
              </a>
            </div>

            <ul className="mt-8 grid gap-3 border-t border-[#1f3b7d] pt-6 text-sm text-[#d7e5ff] sm:grid-cols-3">
              <li className="flex items-start gap-2.5">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#e8c563]" aria-hidden="true" />
                <span>
                  Pedido mínimo atacado a partir de{" "}
                  <strong className="tabular-nums font-bold text-white">
                    {formatBRL(STORE.wholesaleMinOrder)}
                  </strong>
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <Store className="mt-0.5 h-4 w-4 shrink-0 text-[#e8c563]" aria-hidden="true" />
                <span>Loja aberta todos os dias em Aparecida/SP</span>
              </li>
              <li className="flex items-start gap-2.5">
                <Truck className="mt-0.5 h-4 w-4 shrink-0 text-[#e8c563]" aria-hidden="true" />
                <span>Retirada rápida, delivery regional e envio</span>
              </li>
            </ul>
          </div>

          <div className="lg:col-span-6">
            <div className="relative overflow-hidden rounded-2xl border border-[#2a4c99] bg-[#10285e] shadow-[0_24px_48px_-20px_rgba(0,0,0,0.55)]">
              <div className="aspect-[4/3] w-full">
                <img
                  src={withBasePath("/products/hero-showcase.jpg")}
                  alt="Vitrine de mercadorias do Atacado Nardo e Vera: caixa de som Bluetooth, perfume árabe, capas MagSafe e copo térmico inox"
                  className="h-full w-full object-cover"
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#24438a] bg-[#0b1f4b]/95 px-5 py-3.5 text-xs">
                <span className="font-semibold text-white">
                  Variedade de giro rápido com preço de atacado
                </span>
                <Link
                  href="/catalogo?ordenar=ofertas"
                  className="inline-flex items-center gap-1 font-bold text-[#e8c563] transition hover:text-white"
                >
                  Ver ofertas da semana
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
