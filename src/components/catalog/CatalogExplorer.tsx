"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowUpDown, ChevronDown, ChevronRight, MessageCircle, RotateCcw, SlidersHorizontal, X } from "lucide-react";
import { ProductCard } from "@/components/catalog/ProductCard";
import { CatalogFilters, catalogHref, catalogResults, priceLabel, readCatalogState, type CatalogPatch } from "@/components/catalog/CatalogFilters";
import { useCatalog } from "@/components/catalog/CatalogProvider";
import { SORT_OPTIONS, type SortOption } from "@/lib/recommend";

const BADGE_LABEL: Record<string, string> = { "Mais Vendido": "Mais vendido", Oferta: "Oferta", Novidade: "Novidade" };

export function CatalogExplorer() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { products, categories, categoryBySlug, generalWhatsAppUrl } = useCatalog();
  const params = useMemo(() => new URLSearchParams(searchParams.toString()), [searchParams]);
  const state = useMemo(() => readCatalogState(params), [params]);
  const results = useMemo(() => catalogResults(state, products, categories), [state, products, categories]);
  const category = categoryBySlug(state.category);
  const parentCategory = category?.parentSlug ? categoryBySlug(category.parentSlug) : undefined;

  const go = (patch: CatalogPatch) => router.replace(catalogHref(params, patch), { scroll: false });

  const price = priceLabel(state.min, state.max);
  const chips: Array<{ label: string; clear: CatalogPatch }> = [
    ...(state.q ? [{ label: `"${state.q}"`, clear: { q: "" } }] : []),
    ...(category
      ? [{ label: parentCategory ? `${parentCategory.name} · ${category.name}` : category.name, clear: { categoria: "" } }]
      : []),
    ...(state.badge ? [{ label: BADGE_LABEL[state.badge], clear: { badge: "" } }] : []),
    ...(price ? [{ label: price, clear: { de: "", ate: "" } }] : []),
  ];
  const filterCount = chips.length;
  const hasAny = filterCount > 0 || state.sort !== "relevancia";

  const title = state.q ? `"${state.q}"` : category ? category.name : "Todos os produtos";
  const countLabel = `${results.length} ${results.length === 1 ? "resultado" : "resultados"}`;

  const sheetRef = useRef<HTMLDialogElement>(null);
  const filterButtonRef = useRef<HTMLButtonElement>(null);
  const [sheetOpen, setSheetOpen] = useState(false);

  useEffect(() => {
    const dialog = sheetRef.current;
    if (!dialog) return;
    if (sheetOpen && !dialog.open) dialog.showModal();
    if (!sheetOpen && dialog.open) dialog.close();
    document.documentElement.style.overflow = sheetOpen ? "hidden" : "";
    return () => {
      document.documentElement.style.overflow = "";
    };
  }, [sheetOpen]);

  const closeSheet = () => {
    setSheetOpen(false);
    filterButtonRef.current?.focus();
  };

  const chipRow =
    chips.length > 0 ? (
      <div className="flex flex-wrap items-center gap-2">
        {chips.map((chip) => (
          <button
            key={chip.label}
            type="button"
            onClick={() => go(chip.clear)}
            aria-label={`Remover filtro ${chip.label}`}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-[4px] bg-white pl-2.5 pr-2 text-[13px] text-mk-ink shadow-[0_1px_2px_rgb(0_0_0/0.12)] transition-colors hover:text-cobalt-700"
          >
            {chip.label}
            <X className="h-3.5 w-3.5 text-mk-soft" aria-hidden="true" />
          </button>
        ))}
        <button
          type="button"
          onClick={() => router.replace("/catalogo", { scroll: false })}
          className="inline-flex min-h-9 items-center px-1 text-[13px] font-semibold text-cobalt-700 hover:underline"
        >
          Limpar filtros
        </button>
      </div>
    ) : null;

  const sortSelect = (id: string, className: string) => (
    <select
      id={id}
      value={state.sort}
      onChange={(e) => go({ ordenar: e.target.value as SortOption })}
      className={`cursor-pointer appearance-none bg-transparent text-[14px] text-mk-ink focus:outline-none ${className}`}
    >
      {SORT_OPTIONS.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );

  return (
    <div className="nv-container pb-12 pt-3 lg:pt-6">
      <div className="lg:grid lg:grid-cols-[240px_minmax(0,1fr)] lg:gap-x-6">
        <aside className="hidden lg:block" aria-label="Filtros">
          <nav aria-label="Você está em" className="text-[13px] text-mk-soft">
            <ol className="flex flex-wrap items-center gap-1">
              <li>
                <Link href="/" className="text-cobalt-700 hover:underline">
                  Início
                </Link>
              </li>
              <li aria-hidden="true">
                <ChevronRight className="h-3 w-3" />
              </li>
              <li>
                {category || state.q ? (
                  <Link href="/catalogo" className="text-cobalt-700 hover:underline">
                    Catálogo
                  </Link>
                ) : (
                  <span aria-current="page">Catálogo</span>
                )}
              </li>
              {parentCategory ? (
                <>
                  <li aria-hidden="true">
                    <ChevronRight className="h-3 w-3" />
                  </li>
                  <li>
                    <Link href={`/catalogo?categoria=${parentCategory.slug}`} className="text-cobalt-700 hover:underline">
                      {parentCategory.name}
                    </Link>
                  </li>
                </>
              ) : null}
              {category ? (
                <>
                  <li aria-hidden="true">
                    <ChevronRight className="h-3 w-3" />
                  </li>
                  <li aria-current="page">{category.name}</li>
                </>
              ) : null}
            </ol>
          </nav>
          <h1 className="mt-3 break-words text-[24px] font-semibold leading-[30px] text-mk-ink">{title}</h1>
          <p className="tabular-nums mt-1 text-[14px] text-mk-soft" aria-live="polite">
            {countLabel}
          </p>
          {chipRow ? <div className="mt-5">{chipRow}</div> : null}
          <div className="mt-6">
            <CatalogFilters params={params} state={state} />
          </div>
        </aside>

        <div className="min-w-0">
          <div className="lg:hidden">
            <h1 className="break-words text-[18px] font-semibold leading-6 text-mk-ink">
              {title} <span className="tabular-nums text-[14px] font-normal text-mk-soft">{countLabel}</span>
            </h1>
          </div>

          <div className="sticky top-0 z-30 -mx-[clamp(1.25rem,3vw,2rem)] mt-3 flex border-y border-mk-line bg-white lg:hidden">
            <label className="relative flex min-h-12 flex-1 items-center gap-2 px-4">
              <ArrowUpDown className="h-4 w-4 shrink-0 text-cobalt-700" aria-hidden="true" />
              <span className="sr-only">Ordenar por</span>
              {sortSelect("catalogo-ordenar-m", "absolute inset-0 h-full w-full pl-10 pr-8 font-semibold")}
              <ChevronDown className="pointer-events-none absolute right-3 h-4 w-4 text-mk-soft" aria-hidden="true" />
            </label>
            <span aria-hidden="true" className="my-2.5 w-px bg-mk-line" />
            <button
              ref={filterButtonRef}
              type="button"
              onClick={() => setSheetOpen(true)}
              aria-haspopup="dialog"
              className="flex min-h-12 flex-1 items-center justify-center gap-2 px-4 text-[14px] font-semibold text-cobalt-700"
            >
              <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
              Filtrar
              {filterCount ? (
                <span className="tabular-nums flex h-5 min-w-5 items-center justify-center rounded-full bg-cobalt-700 px-1.5 text-[12px] font-bold text-white">
                  {filterCount}
                </span>
              ) : null}
            </button>
          </div>

          {chipRow ? <div className="mt-3 lg:hidden">{chipRow}</div> : null}

          <div className="hidden items-center justify-end gap-2 lg:flex">
            <label htmlFor="catalogo-ordenar" className="text-[14px] text-mk-ink">
              Ordenar por
            </label>
            <span className="relative inline-flex items-center">
              {sortSelect("catalogo-ordenar", "h-9 rounded-[4px] pl-1 pr-6 font-semibold hover:text-cobalt-700")}
              <ChevronDown className="pointer-events-none absolute right-0.5 h-4 w-4 text-cobalt-700" aria-hidden="true" />
            </span>
          </div>

          {results.length > 0 ? (
            <ul className="-mx-3 mt-3 grid grid-cols-2 gap-2 sm:mx-0 sm:grid-cols-3 sm:gap-3 lg:mt-2 lg:gap-4 xl:grid-cols-4">
              {results.map((product, i) => (
                <li key={product.id} className="flex">
                  <ProductCard product={product} eager={i < 4} />
                </li>
              ))}
            </ul>
          ) : (
            <div className="mk-panel mt-3 grid gap-6 p-6 sm:p-10 lg:mt-2 lg:grid-cols-2 lg:items-center">
              <div>
                <h2 className="text-[20px] font-semibold leading-7 text-mk-ink">Nada com esse filtro</h2>
                <p className="mt-2 max-w-md text-[14px] leading-[21px] text-mk-soft">
                  A loja recebe reposição toda semana. Limpe os filtros para ver tudo ou pergunte no WhatsApp se o item chega no
                  próximo lote.
                </p>
              </div>
              <div className="flex flex-wrap gap-3 lg:justify-end">
                <button
                  type="button"
                  onClick={() => router.replace("/catalogo", { scroll: false })}
                  className="inline-flex h-11 items-center gap-2 rounded-[4px] bg-mk-action-tint px-4 text-[14px] font-semibold text-cobalt-700 transition-colors hover:bg-cobalt-100"
                >
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                  Ver todos os produtos
                </button>
                <a
                  href={generalWhatsAppUrl()}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex h-11 items-center gap-2 rounded-[4px] bg-whatsapp px-4 text-[14px] font-semibold text-white transition-colors hover:bg-whatsapp-dark"
                >
                  <MessageCircle className="h-4 w-4" aria-hidden="true" />
                  Perguntar no WhatsApp
                </a>
              </div>
            </div>
          )}
        </div>
      </div>

      <dialog
        ref={sheetRef}
        aria-labelledby="catalogo-filtros-titulo"
        onClose={() => sheetOpen && closeSheet()}
        onClick={(e) => e.target === e.currentTarget && closeSheet()}
        className="inset-x-0 bottom-0 top-auto m-0 max-h-[85dvh] w-full max-w-none flex-col rounded-t-[12px] bg-white p-0 text-mk-ink backdrop:bg-black/45 open:flex lg:hidden"
      >
        <div className="flex items-center justify-between border-b border-mk-line py-1 pl-5 pr-2">
          <h2 id="catalogo-filtros-titulo" className="text-[18px] font-semibold">
            Filtrar
          </h2>
          <button type="button" onClick={closeSheet} aria-label="Fechar filtros" className="flex h-11 w-11 items-center justify-center rounded-full text-mk-ink hover:bg-mk-ground">
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto overscroll-contain px-5 py-4">
          {chipRow ? <div className="mb-5">{chipRow}</div> : null}
          <CatalogFilters params={params} state={state} touch />
        </div>
        <div className="flex gap-3 border-t border-mk-line px-5 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-3">
          {hasAny ? (
            <button
              type="button"
              onClick={() => router.replace("/catalogo", { scroll: false })}
              className="h-12 rounded-[4px] bg-mk-action-tint px-4 text-[14px] font-semibold text-cobalt-700"
            >
              Limpar
            </button>
          ) : null}
          <button type="button" onClick={closeSheet} className="tabular-nums h-12 flex-1 rounded-[4px] bg-cobalt-700 text-[14px] font-semibold text-white hover:bg-cobalt-800">
            Ver {countLabel}
          </button>
        </div>
      </dialog>
    </div>
  );
}
