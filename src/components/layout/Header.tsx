"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Clock, MapPin, Menu, Search, ShoppingBag, X } from "lucide-react";
import { useCart } from "@/components/cart/CartProvider";
import { CATEGORIES } from "@/data/categories";
import { STORE } from "@/data/store";
import { withBasePath } from "@/lib/assets";
import { formatBRL } from "@/lib/catalog";

export function Header() {
  const router = useRouter();
  const { totalUnits, subtotal, openCart, hydrated } = useCart();
  const [searchQuery, setSearchQuery] = useState("");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = searchQuery.trim();
    const url = trimmed ? `/catalogo?q=${encodeURIComponent(trimmed)}` : "/catalogo";
    setMobileMenuOpen(false);
    router.push(url);
  }

  return (
    <header className="sticky top-0 z-40 border-b border-[#dce4f0] bg-white/95 backdrop-blur-sm">
      {/* Topbar institucional */}
      <div className="nv-on-dark bg-[#0b1f4b] text-[#e2ecff]">
        <div className="nv-container flex flex-wrap items-center justify-between gap-x-6 gap-y-1 py-2 text-xs font-medium">
          <div className="flex items-center gap-4">
            <a
              href={STORE.mapsUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 text-[#e2ecff] transition hover:text-[#e8c563]"
            >
              <MapPin className="h-3.5 w-3.5 text-[#e8c563]" aria-hidden="true" />
              <span>{STORE.addressShort}</span>
            </a>
            <span className="hidden items-center gap-1.5 text-[#c9daf9] sm:inline-flex">
              <Clock className="h-3.5 w-3.5 text-[#e8c563]" aria-hidden="true" />
              <span>{STORE.hoursShort}</span>
            </span>
          </div>
          <div className="hidden items-center gap-4 md:flex">
            <span className="text-[#e8c563]">
              Pedido mínimo atacado: {formatBRL(STORE.wholesaleMinOrder)}
            </span>
            <a
              href={STORE.instagramUrl}
              target="_blank"
              rel="noreferrer"
              className="text-[#c9daf9] transition hover:text-white"
            >
              {STORE.instagramHandle}
            </a>
          </div>
        </div>
      </div>

      {/* Main navigation bar */}
      <div className="nv-container flex items-center justify-between gap-4 py-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label={mobileMenuOpen ? "Fechar menu" : "Abrir menu de categorias"}
            aria-expanded={mobileMenuOpen}
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#dce4f0] text-[#0b1f4b] transition hover:bg-[#eef2f8] lg:hidden"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>

          <Link href="/" className="flex items-center gap-3">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-[#e8c563] bg-white shadow-sm">
              <img
                src={withBasePath("/brand/logo-nv.png")}
                alt="Logo Atacado Nardo e Vera"
                className="h-11 w-11 object-contain"
              />
            </span>
            <span className="flex flex-col leading-none">
              <span className="font-display text-xl font-extrabold uppercase tracking-tight text-[#164bb8] sm:text-2xl">
                Atacado
              </span>
              <span className="font-display text-sm font-bold uppercase tracking-wide text-[#8a6412] sm:text-base">
                Nardo e Vera
              </span>
            </span>
          </Link>
        </div>

        {/* Desktop search */}
        <form
          onSubmit={handleSearch}
          className="hidden max-w-md flex-1 items-center lg:flex"
          role="search"
        >
          <div className="relative w-full">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#475569]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar capas, caixas de som, perfumes, Bebê Reborn..."
              aria-label="Buscar produtos no catálogo"
              className="h-11 w-full rounded-lg border border-[#c2d0e6] bg-[#f8fafc] pl-10 pr-24 text-sm text-[#0b1f4b] placeholder:text-[#475569] transition focus:border-[#164bb8] focus:bg-white focus:outline-none"
            />
            <button
              type="submit"
              className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-md bg-[#164bb8] px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-[#103a94]"
            >
              Buscar
            </button>
          </div>
        </form>

        {/* Actions */}
        <div className="flex items-center gap-2 sm:gap-3">
          <nav aria-label="Navegação principal" className="hidden items-center gap-5 lg:flex">
            <Link
              href="/catalogo"
              className="text-sm font-semibold text-[#0b1f4b] transition hover:text-[#164bb8]"
            >
              Catálogo
            </Link>
            <Link
              href="/catalogo?ordenar=ofertas"
              className="text-sm font-semibold text-[#0b1f4b] transition hover:text-[#164bb8]"
            >
              Ofertas
            </Link>
            <Link
              href="/#loja-fisica"
              className="text-sm font-semibold text-[#0b1f4b] transition hover:text-[#164bb8]"
            >
              Loja em Aparecida
            </Link>
          </nav>

          <button
            type="button"
            onClick={openCart}
            aria-label="Abrir carrinho de pedido"
            className="inline-flex h-11 items-center gap-2.5 rounded-lg bg-[#164bb8] px-3.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#103a94] sm:px-4"
          >
            <span className="relative flex items-center">
              <ShoppingBag className="h-4.5 w-4.5" aria-hidden="true" />
              {hydrated && totalUnits > 0 ? (
                <span className="tabular-nums -mr-1 ml-1.5 rounded-full bg-[#f5c400] px-1.5 py-0.5 text-[11px] font-bold leading-none text-[#0b1f4b]">
                  {totalUnits}
                </span>
              ) : null}
            </span>
            <span className="hidden tabular-nums sm:inline">
              {hydrated && subtotal > 0 ? formatBRL(subtotal) : "Meu Pedido"}
            </span>
          </button>
        </div>
      </div>

      {/* Mobile search + menu drawer */}
      <div className="border-t border-[#eef2f8] py-2 lg:hidden">
        <form onSubmit={handleSearch} className="nv-container" role="search">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#475569]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="O que você procura no atacado?"
              aria-label="Buscar produtos no catálogo"
              className="h-10 w-full rounded-lg border border-[#c2d0e6] bg-[#f8fafc] pl-10 pr-20 text-sm text-[#0b1f4b] placeholder:text-[#475569] focus:border-[#164bb8] focus:bg-white focus:outline-none"
            />
            <button
              type="submit"
              className="absolute right-1 top-1/2 -translate-y-1/2 rounded-md bg-[#164bb8] px-3 py-1.5 text-xs font-semibold text-white"
            >
              Buscar
            </button>
          </div>
        </form>
      </div>

      {mobileMenuOpen ? (
        <nav
          aria-label="Categorias no menu móvel"
          className="border-t border-[#dce4f0] bg-white px-5 py-4 shadow-lg lg:hidden"
        >
          <div className="flex flex-col gap-1">
            <Link
              href="/catalogo"
              onClick={() => setMobileMenuOpen(false)}
              className="rounded-lg px-3 py-2.5 text-sm font-bold text-[#164bb8] hover:bg-[#e9f0fd]"
            >
              Ver todo o catálogo
            </Link>
            <Link
              href="/catalogo?ordenar=ofertas"
              onClick={() => setMobileMenuOpen(false)}
              className="rounded-lg px-3 py-2.5 text-sm font-semibold text-[#0b1f4b] hover:bg-[#eef2f8]"
            >
              Ofertas da semana
            </Link>
            <Link
              href="/#loja-fisica"
              onClick={() => setMobileMenuOpen(false)}
              className="rounded-lg px-3 py-2.5 text-sm font-semibold text-[#0b1f4b] hover:bg-[#eef2f8]"
            >
              Endereço e horários (Aparecida/SP)
            </Link>
          </div>
          <div className="mt-3 border-t border-[#dce4f0] pt-3">
            <p className="px-3 text-xs font-semibold uppercase tracking-wide text-[#475569]">
              Departamentos
            </p>
            <div className="mt-2 grid grid-cols-2 gap-1">
              {CATEGORIES.map((category) => (
                <Link
                  key={category.slug}
                  href={`/catalogo?categoria=${category.slug}`}
                  onClick={() => setMobileMenuOpen(false)}
                  className="rounded-lg px-3 py-2 text-sm font-medium text-[#0b1f4b] hover:bg-[#eef2f8]"
                >
                  {category.name}
                </Link>
              ))}
            </div>
          </div>
        </nav>
      ) : null}
    </header>
  );
}
