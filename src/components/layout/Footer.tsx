import Link from "next/link";
import { Clock, Instagram, MapPin, MessageCircle, Phone } from "lucide-react";
import { CATEGORIES } from "@/data/categories";
import { STORE } from "@/data/store";
import { withBasePath } from "@/lib/assets";
import { buildGeneralWhatsAppUrl } from "@/lib/whatsapp";

export function Footer() {
  return (
    <footer className="nv-on-dark border-t-4 border-[#c99a2e] bg-[#0b1f4b] text-[#e2ecff]">
      <div className="nv-container py-14">
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-4">
            <Link href="/" className="inline-flex items-center gap-3">
              <span className="flex h-12 w-12 items-center justify-center overflow-hidden rounded-full border-2 border-[#e8c563] bg-white">
                <img
                  src={withBasePath("/brand/logo-nv.png")}
                  alt="Logo Atacado Nardo e Vera"
                  className="h-11 w-11 object-contain"
                />
              </span>
              <span className="flex flex-col leading-none">
                <span className="font-display text-2xl font-extrabold uppercase text-white">
                  Atacado
                </span>
                <span className="font-display text-base font-bold uppercase text-[#e8c563]">
                  Nardo e Vera
                </span>
              </span>
            </Link>
            <p className="max-w-xs text-sm leading-relaxed text-[#c9daf9]">
              {STORE.tagline}. Catálogo direto de Aparecida/SP para lojistas, revendedores e
              clientes da região.
            </p>
            <div className="flex items-center gap-3 pt-1">
              <a
                href={buildGeneralWhatsAppUrl()}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 rounded-lg bg-[#15803d] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#166534]"
              >
                <MessageCircle className="h-4 w-4" aria-hidden="true" />
                Chamar no WhatsApp
              </a>
            </div>
          </div>

          <div>
            <h3 className="font-display text-lg font-bold uppercase text-white">Departamentos</h3>
            <ul className="mt-4 grid grid-cols-1 gap-2 text-sm text-[#c9daf9]">
              {CATEGORIES.map((category) => (
                <li key={category.slug}>
                  <Link
                    href={`/catalogo?categoria=${category.slug}`}
                    className="transition hover:text-[#e8c563]"
                  >
                    {category.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="font-display text-lg font-bold uppercase text-white">Navegação</h3>
            <ul className="mt-4 space-y-2.5 text-sm text-[#c9daf9]">
              <li>
                <Link href="/catalogo" className="transition hover:text-[#e8c563]">
                  Todos os produtos
                </Link>
              </li>
              <li>
                <Link href="/catalogo?ordenar=ofertas" className="transition hover:text-[#e8c563]">
                  Ofertas no atacado
                </Link>
              </li>
              <li>
                <Link href="/checkout" className="transition hover:text-[#e8c563]">
                  Finalizar pedido
                </Link>
              </li>
              <li>
                <a
                  href={STORE.instagramUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 transition hover:text-[#e8c563]"
                >
                  <Instagram className="h-4 w-4 text-[#e8c563]" aria-hidden="true" />
                  {STORE.instagramHandle}
                </a>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="font-display text-lg font-bold uppercase text-white">
              Loja Física e Atendimento
            </h3>
            <ul className="mt-4 space-y-3 text-sm text-[#c9daf9]">
              <li className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#e8c563]" aria-hidden="true" />
                <a
                  href={STORE.mapsUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="leading-relaxed transition hover:text-white"
                >
                  {STORE.address}
                </a>
              </li>
              <li className="flex items-start gap-2.5">
                <Clock className="mt-0.5 h-4 w-4 shrink-0 text-[#e8c563]" aria-hidden="true" />
                <div>
                  <p>{STORE.hoursWeek}</p>
                  <p>{STORE.hoursSunday}</p>
                </div>
              </li>
              <li className="flex items-start gap-2.5">
                <Phone className="mt-0.5 h-4 w-4 shrink-0 text-[#e8c563]" aria-hidden="true" />
                <div>
                  <p className="tabular-nums font-semibold text-white">{STORE.whatsappDisplay}</p>
                  <p className="tabular-nums text-xs text-[#c9daf9]">
                    Alternativo: {STORE.secondaryPhone}
                  </p>
                </div>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-col items-start justify-between gap-3 border-t border-[#1e3a7a] pt-6 text-xs text-[#c9daf9] sm:flex-row sm:items-center">
          <p>
            © {new Date().getFullYear()} {STORE.name}. Todos os direitos reservados.
          </p>
          <p>Preços e disponibilidade sujeitos à confirmação de estoque no WhatsApp.</p>
        </div>
      </div>
    </footer>
  );
}
