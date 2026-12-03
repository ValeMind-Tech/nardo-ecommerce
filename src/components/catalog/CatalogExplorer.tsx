"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { MessageCircle, RotateCcw, Search, SlidersHorizontal } from "lucide-react";
import { ProductCard } from "@/components/catalog/ProductCard";
import { CATEGORIES } from "@/data/categories";
import { filterProducts, type SortOption } from "@/lib/catalog";
import { buildGeneralWhatsAppUrl } from "@/lib/whatsapp";

const VALID_SORTS: SortOption[] = ["relevancia", "menor-preco", "maior-preco", "ofertas"];

function parseSort(raw: string | null): SortOption {
  return VALID_SORTS.includes(raw as SortOption) ? (raw as SortOption) : "relevancia";
}

export function CatalogExplorer() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const urlCategory = searchParams.get("categoria") ?? "";
  const urlQuery = searchParams.get("q") ?? "";
  const urlSort = parseSort(searchParams.get("ordenar"));

  const [category, setCategory] = useState(urlCategory);
  const [query, setQuery] = useState(urlQuery);
  const [sort, setSort] = useState<SortOption>(urlSort);

  useEffect(() => {
    setCategory(urlCategory);
    setQuery(urlQuery);
    setSort(urlSort);
  }, [urlCategory, urlQuery, urlSort]);

  function syncUrl(nextCat: string, nextQ: string, nextSort: SortOption) {
    const params = new URLSearchParams();
    if (nextCat) params.set("categoria", nextCat);
    if (nextQ.trim()) params.set("q", nextQ.trim());
    if (nextSort && nextSort !== "relevancia") params.set("ordenar", nextSort);
    const qs = params.toString();
    router.replace(qs ? `/catalogo?${qs}` : "/catalogo", { scroll: false });
  }

  function handleCategoryChange(nextCat: string) {
    setCategory(nextCat);
    syncUrl(nextCat, query, sort);
  }

  function handleQueryChange(nextQ: string) {
    setQuery(nextQ);
    syncUrl(category, nextQ, sort);
  }

  function handleSortChange(nextSort: SortOption) {
    setSort(nextSort);
    syncUrl(category, query, nextSort);
  }

  function handleReset() {
    setCategory("");
    setQuery("");
    setSort("relevancia");
    router.replace("/catalogo", { scroll: false });
  }

  const filtered = useMemo(
    () =>
      filterProducts({
        categoria: category || undefined,
        q: query || undefined,
        ordenar: sort,
      }),
    [category, query, sort],
  );

  const activeCategoryObj = CATEGORIES.find((c) => c.slug === category);
  const hasFilters = Boolean(category || query.trim() || sort !== "relevancia");

  return (
    <div className="nv-container py-8 sm:py-12">
      <div className="border-b border-[#dce4f0] pb-6">
        <h1 className="font-display text-4xl font-extrabold uppercase text-[#0b1f4b] sm:text-5xl">
          {activeCategoryObj ? activeCategoryObj.name : "Catálogo Atacado Nardo e Vera"}
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#334155] sm:text-base">
          {activeCategoryObj
            ? activeCategoryObj.description
            : "Filtre por departamento ou busque por produto/SKU. Adicione ao carrinho e envie seu pedido pronto no WhatsApp."}
        </p>
      </div>

      {/* Category tabs */}
      <div
        role="region"
        aria-label="Filtrar por departamento"
        className="mt-6 flex flex-wrap items-center gap-2"
      >
        <button
          type="button"
          onClick={() => handleCategoryChange("")}
          className={`h-10 rounded-full px-4 text-xs font-bold uppercase tracking-wide transition ${
            category === ""
              ? "bg-[#164bb8] text-white shadow-xs"
              : "border border-[#c2d0e6] bg-white text-[#0b1f4b] hover:border-[#164bb8] hover:text-[#164bb8]"
          }`}
        >
          Todos
        </button>
        {CATEGORIES.map((cat) => {
          const active = category === cat.slug;
          return (
            <button
              key={cat.slug}
              type="button"
              onClick={() => handleCategoryChange(cat.slug)}
              className={`h-10 rounded-full px-4 text-xs font-bold uppercase tracking-wide transition ${
                active
                  ? "bg-[#164bb8] text-white shadow-xs"
                  : "border border-[#c2d0e6] bg-white text-[#0b1f4b] hover:border-[#164bb8] hover:text-[#164bb8]"
              }`}
            >
              {cat.name}
            </button>
          );
        })}
      </div>

      {/* Search + Sort bar */}
      <div className="mt-5 flex flex-col gap-3 rounded-xl border border-[#dce4f0] bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#475569]"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => handleQueryChange(e.target.value)}
            placeholder="Filtrar por nome, modelo ou SKU..."
            aria-label="Filtrar catálogo por texto"
            className="h-11 w-full rounded-lg border border-[#c2d0e6] bg-[#f8fafc] pl-10 pr-4 text-sm text-[#0b1f4b] placeholder:text-[#475569] focus:border-[#164bb8] focus:bg-white focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="h-4 w-4 text-[#475569]" aria-hidden="true" />
            <label htmlFor="catalog-sort" className="text-xs font-semibold text-[#334155]">
              Ordenar:
            </label>
            <select
              id="catalog-sort"
              value={sort}
              onChange={(e) => handleSortChange(e.target.value as SortOption)}
              className="h-11 rounded-lg border border-[#c2d0e6] bg-white px-3 py-0 text-sm font-medium leading-none text-[#0b1f4b] focus:border-[#164bb8] focus:outline-none"
            >
              <option value="relevancia">Destaques</option>
              <option value="ofertas">Maiores descontos</option>
              <option value="menor-preco">Menor preço</option>
              <option value="maior-preco">Maior preço</option>
            </select>
          </div>

          {hasFilters ? (
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex h-11 items-center gap-1.5 rounded-lg border border-[#c2d0e6] px-3.5 text-xs font-semibold text-[#0b1f4b] transition hover:bg-[#eef2f8]"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Limpar filtros
            </button>
          ) : null}
        </div>
      </div>

      {/* Results count */}
      <div className="mt-5 flex items-center justify-between text-sm text-[#475569]">
        <p className="tabular-nums font-medium">
          Exibindo <strong className="text-[#0b1f4b]">{filtered.length}</strong>{" "}
          {filtered.length === 1 ? "produto" : "produtos"}
        </p>
      </div>

      {/* Grid or Empty State */}
      {filtered.length > 0 ? (
        <div className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {filtered.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      ) : (
        <div className="mt-8 rounded-2xl border border-[#dce4f0] bg-white p-10 text-center">
          <p className="font-display text-2xl font-bold uppercase text-[#0b1f4b]">
            Nenhum item encontrado para essa busca
          </p>
          <p className="mx-auto mt-2 max-w-md text-sm text-[#475569]">
            Limpe os filtros para ver todo o catálogo ou pergunte no WhatsApp — recebemos reposições
            semanais na loja física em Aparecida/SP.
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex h-11 items-center gap-2 rounded-lg bg-[#164bb8] px-5 text-sm font-semibold text-white transition hover:bg-[#103a94]"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              Ver todos os produtos
            </button>
            <a
              href={buildGeneralWhatsAppUrl()}
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-11 items-center gap-2 rounded-lg bg-[#15803d] px-5 text-sm font-semibold text-white transition hover:bg-[#166534]"
            >
              <MessageCircle className="h-4 w-4" aria-hidden="true" />
              Consultar no WhatsApp
            </a>
          </div>
        </div>
      )}
    </div>
  );
}
