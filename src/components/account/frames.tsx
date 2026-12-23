import Link from "next/link";
import type { ReactNode } from "react";
import { MapPin, Package, ShieldCheck, UserRound } from "lucide-react";
import { LogoutButton } from "./LogoutButton";

export const HEADING = "font-display text-[clamp(1.65rem,4.6vw,2.15rem)] font-bold leading-[1.08] tracking-[-0.035em] text-mk-ink";
export const SUBHEADING = "font-display text-[1.25rem] font-bold leading-tight tracking-[-0.03em] text-mk-ink";

/** Telas de entrada (entrar, criar conta, senha, confirmação): uma superfície clara e estreita, centrada. */
export function AuthFrame({ title, intro, children, footer }: { title: string; intro?: ReactNode; children: ReactNode; footer?: ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-[31rem] px-2.5 pb-10 pt-2 sm:px-0 sm:pt-6">
      <section className="conta-panel px-5 py-6 sm:px-8 sm:py-8" aria-labelledby="conta-titulo">
        <h1 id="conta-titulo" className={HEADING}>
          {title}
        </h1>
        {intro ? <div className="mt-2 text-[15px] leading-6 text-mk-soft">{intro}</div> : null}
        <div className="mt-6">{children}</div>
      </section>
      {footer ? <div className="mt-4 px-2 text-center text-[14.5px] leading-6 text-mk-soft">{footer}</div> : null}
    </div>
  );
}

const NAV = [
  { key: "perfil", href: "/conta", label: "Perfil", icon: UserRound },
  { key: "enderecos", href: "/conta/enderecos", label: "Endereços", icon: MapPin },
  { key: "pedidos", href: "/conta/pedidos", label: "Meus pedidos", icon: Package },
  { key: "privacidade", href: "/conta/privacidade", label: "Privacidade", icon: ShieldCheck },
] as const;

export type AccountSection = (typeof NAV)[number]["key"];

/** Páginas de quem já entrou: menu da conta (lateral no computador, faixa rolável no celular) e o conteúdo. */
export function AccountFrame({ active, title, intro, children }: { active: AccountSection; title: string; intro?: ReactNode; children: ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-[80rem] px-2.5 pb-10 sm:px-5 lg:px-8">
      <div className="lg:grid lg:grid-cols-[15rem_minmax(0,1fr)] lg:items-start lg:gap-6">
        <nav aria-label="Minha conta" className="conta-nav lg:sticky lg:top-32">
          <p className="max-lg:sr-only px-3 pb-2 pt-1 text-[13px] font-semibold text-mk-soft">Minha conta</p>
          <ul className="nv-shelf-track flex gap-1.5 overflow-x-auto lg:flex-col lg:overflow-visible">
            {NAV.map(({ key, href, label, icon: Icon }) => (
              <li key={key} className="shrink-0">
                <Link href={href} aria-current={active === key ? "page" : undefined} className="conta-nav-link">
                  <Icon className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
                  {label}
                </Link>
              </li>
            ))}
            <li className="shrink-0 lg:mt-2 lg:border-t lg:border-mk-line lg:pt-2">
              <LogoutButton className="conta-nav-link w-full" />
            </li>
          </ul>
        </nav>
        <div className="mt-3 min-w-0 lg:mt-0" id="conteudo-conta">
          <div className="px-1.5 pb-4 pt-1 sm:px-0">
            <h1 className={HEADING}>{title}</h1>
            {intro ? <div className="mt-1.5 max-w-[62ch] text-[15px] leading-6 text-mk-soft">{intro}</div> : null}
          </div>
          {children}
        </div>
      </div>
    </div>
  );
}

export function Panel({ title, children, className = "", headingId }: { title?: string; children: ReactNode; className?: string; headingId?: string }) {
  return (
    <section className={`conta-panel px-4 py-5 sm:px-6 sm:py-6 ${className}`} aria-labelledby={title ? headingId : undefined}>
      {title ? (
        <h2 id={headingId} className={SUBHEADING}>
          {title}
        </h2>
      ) : null}
      {children}
    </section>
  );
}
