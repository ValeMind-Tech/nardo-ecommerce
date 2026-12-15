import Link from "next/link";
import { Coins, Heart, MessageCircle, Package, PlayCircle, Tag, TrendingUp, type LucideIcon } from "lucide-react";
import { formatBRL } from "@/lib/catalog";

interface Shortcut {
  title: string;
  text: string;
  action: string;
  href: string;
  external?: boolean;
  icon: LucideIcon;
}

const CARDS: Shortcut[] = [
  { title: "Até R$ 20", text: "Itens baratos para completar o pedido", action: "Mostrar produtos", href: "/catalogo?ate=20", icon: Coins },
  { title: "Kits para revenda", text: "Combos e kits fechados", action: "Ver kits", href: "/catalogo?q=kit", icon: Package },
  { title: "Mais vendidos", text: "Os que mais saem no balcão", action: "Ver mais vendidos", href: "/catalogo?badge=mais-vendido", icon: TrendingUp },
  { title: "Ofertas", text: "Maiores descontos da loja", action: "Ver ofertas", href: "/catalogo?ordenar=ofertas", icon: Tag },
  { title: "Como funciona", text: "", action: "Como funciona", href: "#como-funciona", icon: MessageCircle },
];

const ROUND: { label: string; href: string; icon: LucideIcon }[] = [
  { label: "Ofertas", href: "/catalogo?ordenar=ofertas", icon: Tag },
  { label: "Vídeos", href: "/videos", icon: PlayCircle },
  { label: "Mais vendidos", href: "/catalogo?badge=mais-vendido", icon: TrendingUp },
  { label: "Até R$ 20", href: "/catalogo?ate=20", icon: Coins },
  { label: "Kits", href: "/catalogo?q=kit", icon: Package },
  { label: "Lista", href: "/lista", icon: Heart },
];

function ShortcutLink({ s }: { s: Shortcut }) {
  const Icon = s.icon;
  const cls =
    "group flex h-full min-h-[4.5rem] items-center gap-3 px-3 py-3 transition-colors hover:bg-cobalt-50 focus-visible:outline-offset-[-3px] lg:px-4";
  const body = (
    <>
      <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-cobalt-50 text-cobalt-700 transition-colors group-hover:bg-white">
        <Icon className="h-5 w-5" strokeWidth={1.75} />
      </span>
      <span className="min-w-0">
        <span className="block text-[14px] font-semibold leading-tight text-mk-ink group-hover:text-cobalt-700">{s.title}</span>
        <span className="mt-0.5 block text-[12px] leading-snug text-mk-soft">{s.text}</span>
      </span>
    </>
  );
  return s.external ? (
    <a href={s.href} target="_blank" rel="noreferrer" className={cls}>
      {body}
    </a>
  ) : (
    <Link href={s.href} className={cls}>
      {body}
    </Link>
  );
}

/** Atalhos de intenção: ícones redondos no celular (como no app) e uma faixa única de atalhos no tablet e desktop. */
export function IntentShortcuts({ minOrder }: { minOrder: number }) {
  const cards = CARDS.map((card) => card.title === "Como funciona" ? { ...card, text: `Pedido a partir de ${formatBRL(minOrder)}` } : card);
  return (
    <>
      <nav aria-label="Atalhos rápidos" className="bg-white sm:hidden">
        <ul className="grid grid-cols-6 px-1 pb-3 pt-3">
          {ROUND.map(({ label, href, icon: Icon }) => (
            <li key={href}>
              <Link href={href} className="flex min-h-11 flex-col items-center gap-1 text-center text-[11px] leading-tight text-mk-ink">
                <span aria-hidden="true" className="flex h-12 w-12 items-center justify-center rounded-full bg-cobalt-50 text-cobalt-700 ring-1 ring-cobalt-100">
                  <Icon className="h-[22px] w-[22px]" strokeWidth={1.75} />
                </span>
                {label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <nav aria-label="Atalhos de compra" className={`hidden sm:block`}>
        <ul className="mk-panel grid grid-cols-3 divide-mk-line overflow-hidden lg:grid-cols-5 lg:divide-x">
          {cards.map((s) => (
            <li key={s.title} className="border-mk-line [&:nth-child(n+4)]:border-t lg:[&:nth-child(n+4)]:border-t-0">
              <ShortcutLink s={s} />
            </li>
          ))}
        </ul>
      </nav>
    </>
  );
}
