import Link from "next/link";
import { MessageCircle, Store, Wallet, type LucideIcon } from "lucide-react";
import { SHELL } from "@/components/layout/shell";
import type { StoreInfo } from "@/lib/catalog-types";
import { formatBRL } from "@/lib/catalog";
import { buildGeneralWhatsAppUrl } from "@/lib/whatsapp";

interface Fact {
  icon: LucideIcon;
  title: string;
  text: string;
  link: { label: string; href: string; external?: boolean };
}

const linkClass = "tabular-nums mt-2 inline-flex min-h-11 items-center text-[14px] text-cobalt-700 hover:underline";

/** Fileira de garantias reais, como a de "Escolha como pagar" do Mercado Livre. Destino do atalho "Como funciona". */
export function TrustRow({ store, onlinePayments = false }: { store: StoreInfo; onlinePayments?: boolean }) {
  const facts: Fact[] = [
    {
      icon: Wallet,
      title: onlinePayments ? "Pague online ou combine com a loja" : "Pague na loja como preferir",
      text: onlinePayments
        ? "Pix, cartão ou boleto pelo Mercado Pago com confirmação na hora, ou combine o pagamento com a equipe na hora de confirmar o pedido."
        : "Pix, cartão ou dinheiro. O pagamento é combinado com a equipe na hora de confirmar o pedido, sem pagar nada pelo site.",
      link: { label: "Montar meu pedido", href: "/catalogo" },
    },
    {
      icon: Store,
      title: "Retire hoje em Aparecida",
      text: `Aberta 7 dias por semana: ${store.hoursWeek.toLowerCase()} e ${store.hoursSunday.toLowerCase()}. ${store.deliveryNote}.`,
      link: { label: "Como chegar", href: store.mapsUrl, external: true },
    },
    {
      icon: MessageCircle,
      title: "Atendimento humano no WhatsApp",
      text: `Monte o pedido a partir de ${formatBRL(store.wholesaleMinOrder)} aqui no site. Ele chega pronto no WhatsApp e uma pessoa da loja confirma estoque, valor e retirada.`,
      link: { label: `Chamar no ${store.whatsappDisplay}`, href: buildGeneralWhatsAppUrl(store), external: true },
    },
  ];
  return (
    <section id="como-funciona" aria-labelledby="como-funciona-titulo" className="scroll-mt-28 bg-white">
      <h2 id="como-funciona-titulo" className="sr-only">
        Como funciona a compra
      </h2>
      <ul className={`${SHELL} grid gap-8 py-10 sm:grid-cols-3 sm:gap-0 lg:py-14`}>
        {facts.map(({ icon: Icon, title, text, link }, i) => (
          <li
            key={title}
            className={`flex flex-col items-center px-4 text-center lg:px-10 ${i > 0 ? "sm:border-l sm:border-mk-line" : ""}`}
          >
            <Icon className="h-12 w-12 text-cobalt-700" strokeWidth={1.25} aria-hidden="true" />
            <h3 className="mt-4 text-[18px] leading-snug text-mk-ink lg:text-[20px]">{title}</h3>
            <p className="mt-2 max-w-[22rem] text-[14px] leading-relaxed text-mk-soft">{text}</p>
            {link.external ? (
              <a href={link.href} target="_blank" rel="noreferrer" className={linkClass}>
                {link.label}
              </a>
            ) : (
              <Link href={link.href} className={linkClass}>
                {link.label}
              </Link>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
