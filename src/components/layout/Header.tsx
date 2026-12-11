"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronDown, ChevronRight, MapPin, Menu, ShoppingCart, X } from "lucide-react";
import { useCart } from "@/components/cart/CartProvider";
import { CategoryIcon } from "@/components/home/CategoryIcon";
import { SHELL } from "@/components/layout/shell";
import { useShopper } from "@/components/shopper/ShopperProvider";
import { BrandMark } from "@/components/ui/BrandMark";
import { SearchForm } from "@/components/ui/SearchForm";
import { StoreStatus } from "@/components/ui/StoreStatus";
import { TesseraMeter } from "@/components/ui/TesseraMeter";
import { ExploreIcon } from "@/components/video/ExploreIcon";
import { CATEGORIES } from "@/data/categories";
import { STORE } from "@/data/store";
import { formatBRL } from "@/lib/catalog";

const NAV = [
  { href: "/catalogo?ordenar=ofertas", label: "Ofertas" },
  { href: "/videos", label: "Explorar" },
  { href: "/catalogo?badge=mais-vendido", label: "Mais vendidos" },
  { href: "/lista", label: "Minha lista" },
];

/** "Rua Felipe Pedroso, 130" a partir do endereço curto da loja. */
const STREET = STORE.addressShort.split(/\s[–-]\s/)[0];

function useDismiss(open: boolean, close: () => void, root: React.RefObject<HTMLElement | null>, trigger?: React.RefObject<HTMLElement | null>) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      close();
      trigger?.current?.focus();
    };
    const onPointer = (e: PointerEvent) => {
      if (root.current && !root.current.contains(e.target as Node)) close();
    };
    window.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, [open, close, root, trigger]);
}

function CartButton({ className = "" }: { className?: string }) {
  const { totalUnits, subtotal, openCart, hydrated } = useCart();
  const units = hydrated ? totalUnits : 0;
  const total = hydrated ? subtotal : 0;

  return (
    <button
      type="button"
      onClick={openCart}
      className={`flex min-h-11 flex-col items-center justify-center gap-1 rounded-[4px] px-2 text-left text-white lg:flex-row lg:gap-2.5 transition-colors hover:bg-white/10 focus-visible:outline-white ${className}`}
    >
      <span className="relative shrink-0">
        <ShoppingCart className="h-6 w-6" strokeWidth={1.75} aria-hidden="true" />
        {units > 0 ? (
          <span className="tabular-nums absolute -right-2 -top-1.5 min-w-[18px] rounded-full bg-white px-1 text-center text-[11px] font-bold leading-[18px] text-cobalt-900">
            {units}
          </span>
        ) : null}
      </span>
      <span className="flex flex-col gap-1">
        <span className="tabular-nums whitespace-nowrap text-[13px] font-semibold leading-none max-lg:hidden">
          {units > 0 ? formatBRL(total) : "Meu pedido"}
        </span>
        <span className="block w-9 lg:w-[5.5rem]">
          <TesseraMeter subtotal={total} size="sm" tone="dark" showLabel={false} />
        </span>
      </span>
      <span className="sr-only">
        {hydrated ? `, ${totalUnits} ${totalUnits === 1 ? "peça" : "peças"}. Abrir pedido` : ". Abrir pedido"}
      </span>
    </button>
  );
}

function LocationLink() {
  return (
    <a
      href={STORE.mapsUrl}
      target="_blank"
      rel="noreferrer"
      className="group flex min-h-9 items-center gap-1.5 text-cobalt-100 hover:text-white focus-visible:outline-white"
    >
      <MapPin className="h-[18px] w-[18px] shrink-0" strokeWidth={1.75} aria-hidden="true" />
      <span className="flex min-w-0 flex-col gap-0.5 leading-tight">
        <span className="text-[11px]">Retirar em Aparecida</span>
        <span className="truncate text-[13px] text-white group-hover:underline">
          {STREET}
          <span className="sr-only"> (abre o Google Maps)</span>
        </span>
      </span>
    </a>
  );
}

/** Faixa de retirada do celular e tablet: toque abre o mapa; no celular leva também o estado da loja. */
function PickupBar() {
  return (
    <div className="flex items-center gap-2">
      <a
        href={STORE.mapsUrl}
        target="_blank"
        rel="noreferrer"
        className="group flex h-10 min-w-0 flex-1 items-center gap-2 rounded-[6px] bg-cobalt-950/40 px-2.5 text-[13px] ring-1 ring-inset ring-white/10 transition-colors hover:bg-cobalt-950/60 focus-visible:outline-white"
      >
        <MapPin className="h-[18px] w-[18px] shrink-0 text-gold-300" strokeWidth={2} aria-hidden="true" />
        <span className="min-w-0 flex-1 truncate">
          <span className="text-cobalt-100 max-sm:sr-only">Retirar em Aparecida · </span>
          <span className="font-semibold text-white">{STREET}</span>
          <span className="sr-only"> (abre o Google Maps)</span>
        </span>
        <ChevronRight className="h-4 w-4 shrink-0 text-cobalt-200 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
      </a>
      <span className="shrink-0 sm:hidden">
        <StoreStatus variant="chip" compact />
      </span>
    </div>
  );
}

export function Header() {
  const pathname = usePathname();
  const { saved } = useShopper();
  const [menuOpen, setMenuOpen] = useState(false);
  const [deptOpen, setDeptOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const deptRef = useRef<HTMLDivElement>(null);
  const deptButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    setMenuOpen(false);
    setDeptOpen(false);
  }, [pathname]);

  const closeMenu = useRef(() => setMenuOpen(false)).current;
  const closeDept = useRef(() => setDeptOpen(false)).current;
  useDismiss(menuOpen, closeMenu, menuRef, menuButtonRef);
  useDismiss(deptOpen, closeDept, deptRef, deptButtonRef);

  const isActive = (href: string) => !href.includes("?") && pathname.startsWith(href);
  const navLink =
    "flex min-h-11 items-center gap-1.5 rounded-[4px] px-2 text-[14px] text-cobalt-50 transition-colors hover:text-white hover:underline focus-visible:outline-white aria-[current=page]:font-semibold aria-[current=page]:text-white";

  return (
    <header className="relative z-40 bg-cobalt-900 text-white lg:sticky lg:top-0">
      {/* Desktop: duas linhas de 64 + 45px; o feed de /videos conta com 109px de cabeçalho. */}
      <div className={`${SHELL} max-lg:hidden`}>
        <div className="grid h-16 grid-cols-[13.5rem_minmax(0,37.5rem)_1fr] items-center gap-x-8">
          <BrandMark tone="dark" />
          <SearchForm id="busca-topo" />
          <p className="justify-self-end">
            <StoreStatus variant="chip" />
          </p>
        </div>
        <div className="grid h-[45px] grid-cols-[13.5rem_minmax(0,1fr)_auto] items-center gap-x-8">
          <LocationLink />
          <nav aria-label="Principal" className="-ml-2 flex items-center gap-1">
            <div ref={deptRef} className="relative">
              <button
                ref={deptButtonRef}
                type="button"
                onClick={() => setDeptOpen((v) => !v)}
                aria-expanded={deptOpen}
                aria-controls="menu-categorias"
                className={`${navLink} ${deptOpen ? "text-white underline" : ""}`}
              >
                Categorias
                <ChevronDown
                  className={`h-3.5 w-3.5 transition-transform duration-200 ${deptOpen ? "rotate-180" : ""}`}
                  aria-hidden="true"
                />
              </button>
              {deptOpen ? (
                // .mk-panel fixa position: relative fora das camadas do Tailwind, então o posicionamento fica no invólucro.
                <div id="menu-categorias" className="absolute left-0 top-full z-10 mt-1 w-[19rem]">
                <div className="mk-panel py-2 text-mk-ink shadow-[0_6px_16px_rgb(0_0_0/0.18)]">
                  <ul>
                    {CATEGORIES.map((c) => (
                      <li key={c.slug}>
                        <Link
                          href={`/catalogo?categoria=${c.slug}`}
                          onClick={() => setDeptOpen(false)}
                          className="flex min-h-11 items-center gap-3 px-4 text-[14px] transition-colors hover:bg-cobalt-700 hover:text-white focus-visible:outline-offset-[-2px]"
                        >
                          <CategoryIcon icon={c.icon} className="h-5 w-5 shrink-0" />
                          {c.name}
                        </Link>
                      </li>
                    ))}
                  </ul>
                  <Link
                    href="/catalogo"
                    onClick={() => setDeptOpen(false)}
                    className="mx-2 mt-1 flex min-h-11 items-center border-t border-mk-line px-2 text-[14px] font-semibold text-cobalt-700 hover:underline"
                  >
                    Ver todo o catálogo
                  </Link>
                </div>
                </div>
              ) : null}
            </div>
            {NAV.map((item) => (
              <Link key={item.href} href={item.href} aria-current={isActive(item.href) ? "page" : undefined} className={navLink}>
                {item.href === "/videos" ? (
                  <ExploreIcon active={isActive("/videos")} className="h-4 w-4 [--explore-fill:#ffffff] [--explore-hole:var(--color-cobalt-900)]" />
                ) : null}
                {item.label}
                {item.href === "/lista" && saved.length > 0 ? (
                  <span className="tabular-nums rounded-full bg-white/15 px-1.5 text-[12px] leading-5">{saved.length}</span>
                ) : null}
              </Link>
            ))}
          </nav>
          <CartButton className="-mr-2" />
        </div>
      </div>

      {/* Celular e tablet: menu, logo e pedido; busca inteira embaixo; linha de retirada. */}
      <div ref={menuRef} className="lg:hidden">
        <div className={`${SHELL} flex h-14 items-center gap-2`}>
          <button
            ref={menuButtonRef}
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            aria-label={menuOpen ? "Fechar menu" : "Abrir menu de departamentos"}
            aria-expanded={menuOpen}
            aria-controls="menu-departamentos"
            className="flex h-11 w-11 items-center justify-center rounded-[4px] transition-colors hover:bg-white/10 focus-visible:outline-white"
          >
            {menuOpen ? <X className="h-6 w-6" aria-hidden="true" /> : <Menu className="h-6 w-6" aria-hidden="true" />}
          </button>
          <BrandMark tone="dark" />
          <span className="ml-auto max-sm:hidden">
            <StoreStatus variant="chip" />
          </span>
          <CartButton className="ml-auto sm:ml-2" />
        </div>
        <div className={`${SHELL} pb-1`}>
          <SearchForm id="busca-mobile" />
        </div>
        <div className={`${SHELL} pb-2 pt-1`}>
          <PickupBar />
        </div>

        {menuOpen ? (
          <nav
            id="menu-departamentos"
            aria-label="Departamentos"
            className="max-h-[calc(100dvh-9.5rem)] overflow-y-auto border-t border-white/10 bg-white text-mk-ink shadow-[0_6px_16px_rgb(0_0_0/0.18)]"
          >
            <ul className={`${SHELL} grid grid-cols-2 gap-x-3 py-2`}>
              {CATEGORIES.map((c) => (
                <li key={c.slug}>
                  <Link
                    href={`/catalogo?categoria=${c.slug}`}
                    onClick={() => setMenuOpen(false)}
                    className="flex min-h-12 items-center gap-2.5 border-b border-mk-line px-1 text-[14px] transition-colors hover:text-cobalt-700"
                  >
                    <CategoryIcon icon={c.icon} className="h-5 w-5 shrink-0 text-cobalt-700" />
                    {c.name}
                  </Link>
                </li>
              ))}
            </ul>
            <ul className={`${SHELL} flex flex-wrap gap-x-5 pb-3 text-[14px]`}>
              {[{ href: "/catalogo", label: "Todo o catálogo" }, ...NAV].map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={() => setMenuOpen(false)}
                    className="flex min-h-11 items-center gap-1.5 font-semibold text-cobalt-700 hover:underline"
                  >
                    {item.href === "/videos" ? <ExploreIcon active={isActive("/videos")} className="h-4 w-4" /> : null}
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
            <p className={`${SHELL} border-t border-mk-line py-3 text-[13px]`}>
              <StoreStatus tone="light" />
            </p>
          </nav>
        ) : null}
      </div>
    </header>
  );
}
