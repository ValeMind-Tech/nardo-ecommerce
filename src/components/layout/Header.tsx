"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowRight, ChevronDown, Menu, ShoppingCart, UserRound, X } from "lucide-react";
import { useCustomer } from "@/components/account/CustomerProvider";
import { useCart } from "@/components/cart/CartProvider";
import { CategoryIcon } from "@/components/home/CategoryIcon";
import { useCatalog } from "@/components/catalog/CatalogProvider";
import { SHELL } from "@/components/layout/shell";
import { useShopper } from "@/components/shopper/ShopperProvider";
import { BrandMark } from "@/components/ui/BrandMark";
import { SearchForm } from "@/components/ui/SearchForm";
import { StoreStatus } from "@/components/ui/StoreStatus";
import { TesseraMeter } from "@/components/ui/TesseraMeter";
import { ExploreIcon } from "@/components/video/ExploreIcon";
import { DeliveryButton } from "./Delivery";
import { thumbOf, withBasePath } from "@/lib/assets";
import { formatBRL } from "@/lib/catalog";

const NAV = [
  { href: "/catalogo?ordenar=ofertas", label: "Ofertas" },
  { href: "/videos", label: "Explorar" },
  { href: "/catalogo?badge=mais-vendido", label: "Mais vendidos" },
  { href: "/lista", label: "Minha lista" },
];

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
      className={`mare-cart flex min-h-11 flex-col items-center justify-center gap-1 rounded-[4px] px-2 text-left text-white lg:flex-row lg:gap-2.5 transition-colors hover:bg-white/10 focus-visible:outline-white ${className}`}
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

export function Header() {
  const pathname = usePathname();
  const { enabled: accountEnabled, customer } = useCustomer();
  const { saved } = useShopper();
  const { categories, categoryPhotos } = useCatalog();
  const roots = categories.filter((category) => !category.parentSlug);
  const childrenOf = (slug: string) => categories.filter((category) => category.parentSlug === slug);
  const photoBySlug = new Map(categoryPhotos().map(({ category, image }) => [category.slug, image]));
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
    <header className="mare-header relative z-40 lg:sticky lg:top-0">
      <div className="desktop-header max-lg:hidden">
        <div className="desktop-row">
          <BrandMark tone="dark" />
          <SearchForm id="busca-topo" />
          <div className="flex items-center gap-2 justify-self-end">
            <CartButton />
          </div>
        </div>
        <div className="desktop-row">
          <DeliveryButton />
          <nav aria-label="Principal">
            <div ref={deptRef} className="relative" onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) closeDept(); }}>
              <button
                ref={deptButtonRef}
                type="button"
                onClick={() => setDeptOpen((v) => !v)}
                aria-expanded={deptOpen}
                aria-controls="menu-categorias"
                className={navLink}
              >
                Categorias
                <ChevronDown
                  className={`h-3.5 w-3.5 transition-transform duration-200 ${deptOpen ? "rotate-180" : ""}`}
                  aria-hidden="true"
                />
              </button>
              {deptOpen ? (
                <div id="menu-categorias">
                  <ul>
                    {roots.map((category) => {
                      const image = photoBySlug.get(category.slug) ?? null;
                      const children = childrenOf(category.slug);
                      return (
                        <li key={category.slug} className="menu-group">
                          <Link href={`/catalogo?categoria=${category.slug}`} onClick={closeDept}>
                            {image ? (
                              <img src={withBasePath(thumbOf(image))} alt="" width={44} height={44} />
                            ) : (
                              <CategoryIcon icon={category.icon} className="size-6" />
                            )}
                            {category.name}
                          </Link>
                          {children.length > 0 ? (
                            <div className="menu-sub">
                              {children.map((child) => (
                                <Link key={child.slug} href={`/catalogo?categoria=${child.slug}`} onClick={closeDept}>
                                  {child.name}
                                </Link>
                              ))}
                            </div>
                          ) : null}
                        </li>
                      );
                    })}
                  </ul>
                  <Link href="/catalogo" onClick={closeDept}>
                    Ver todo o catálogo <ArrowRight size={17} aria-hidden />
                  </Link>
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
            {accountEnabled ? (
              <Link
                href={customer ? "/conta" : "/conta/entrar"}
                aria-current={pathname.startsWith("/conta") ? "page" : undefined}
                className={navLink}
              >
                <UserRound className="h-4 w-4 shrink-0" aria-hidden="true" />
                {customer ? "Minha conta" : "Entrar"}
              </Link>
            ) : null}
          </nav>
          <div className="justify-self-end"><StoreStatus variant="chip" /></div>
        </div>
      </div>

      {/* Celular e tablet: menu, logo e pedido; busca inteira embaixo; linha de retirada. */}
      <div ref={menuRef} className="mare-mobile lg:hidden">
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
          <div className="ml-auto flex items-center"><CartButton /></div>
        </div>
        <div className={`${SHELL} pb-1`}>
          <SearchForm id="busca-mobile" />
        </div>
        <div className={`${SHELL} pb-2 pt-1`}>
          <div className="flex items-center gap-2">
            <DeliveryButton />
            <span className="shrink-0 sm:hidden"><StoreStatus variant="chip" compact /></span>
          </div>
        </div>

        {menuOpen ? (
          <nav
            id="menu-departamentos"
            aria-label="Departamentos"
            className="max-h-[calc(100dvh-9.5rem)] overflow-y-auto border-t border-white/10 bg-white text-mk-ink shadow-[0_6px_16px_rgb(0_0_0/0.18)]"
          >
            <ul className={`${SHELL} grid grid-cols-2 gap-x-3 py-2`}>
              {roots.map((c) => {
                const children = childrenOf(c.slug);
                return (
                  <li key={c.slug}>
                    <Link
                      href={`/catalogo?categoria=${c.slug}`}
                      onClick={() => setMenuOpen(false)}
                      className={`flex min-h-12 items-center gap-2.5 px-1 text-[14px] transition-colors hover:text-cobalt-700 ${
                        children.length ? "" : "border-b border-mk-line"
                      }`}
                    >
                      <CategoryIcon icon={c.icon} className="h-5 w-5 shrink-0 text-cobalt-700" />
                      {c.name}
                    </Link>
                    {children.length > 0 ? (
                      <ul className="mb-1 border-b border-mk-line pb-1">
                        {children.map((child) => (
                          <li key={child.slug}>
                            <Link
                              href={`/catalogo?categoria=${child.slug}`}
                              onClick={() => setMenuOpen(false)}
                              className="flex min-h-10 items-center gap-1.5 rounded-[6px] pl-8 pr-1 text-[13px] text-mk-soft transition-colors hover:text-cobalt-700"
                            >
                              <span aria-hidden="true" className="text-mk-soft/60">
                                ↳
                              </span>
                              {child.name}
                            </Link>
                          </li>
                        ))}
                      </ul>
                    ) : null}
                  </li>
                );
              })}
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
              {accountEnabled ? (
                <li>
                  <Link
                    href={customer ? "/conta" : "/conta/entrar"}
                    onClick={() => setMenuOpen(false)}
                    className="flex min-h-11 items-center gap-1.5 font-semibold text-cobalt-700 hover:underline"
                  >
                    <UserRound className="h-4 w-4 shrink-0" aria-hidden="true" />
                    {customer ? "Minha conta" : "Entrar"}
                  </Link>
                </li>
              ) : null}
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
