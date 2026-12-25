"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import Link from "next/link";
import { Search, SlidersHorizontal, X } from "lucide-react";
import type { Category } from "@/lib/catalog-types";
import { inputClass, labelClass } from "@/components/admin/FormParts";

const STATUS = [
  { value: "", label: "Todos" },
  { value: "publicado", label: "À venda" },
  { value: "oculto", label: "Sem estoque" },
];
const SELOS = [
  { value: "", label: "Todos os selos" },
  { value: "Mais Vendido", label: "Mais Vendido" },
  { value: "Oferta", label: "Oferta" },
  { value: "Novidade", label: "Novidade" },
  { value: "sem", label: "Sem selo" },
];
const OFERTAS = [
  { value: "", label: "Todos" },
  { value: "1", label: "Só em oferta" },
];
const ORDENAR = [
  { value: "ordem", label: "Ordem da vitrine" },
  { value: "nome", label: "Nome (A–Z)" },
  { value: "menor-preco", label: "Menor preço" },
  { value: "maior-preco", label: "Maior preço" },
  { value: "desconto", label: "Maior desconto" },
];

export function ProductFilters({
  categories,
  q,
  categoria,
  status,
  selo,
  ofertas,
  ordenar,
  total,
  resultCount,
}: {
  categories: Category[];
  q: string;
  categoria: string;
  status: string;
  selo: string;
  ofertas: string;
  ordenar: string;
  total: number;
  resultCount: number;
}) {
  const router = useRouter();
  const params = useSearchParams();
  const [search, setSearch] = useState(q);

  const navigate = (patch: Record<string, string>) => {
    const next = new URLSearchParams(params.toString());
    for (const [key, value] of Object.entries(patch)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    const query = next.toString();
    router.replace(query ? `/admin/produtos?${query}` : "/admin/produtos");
  };

  const submitSearch = (event: FormEvent) => {
    event.preventDefault();
    navigate({ q: search.trim() });
  };

  const filtered = Boolean(q || categoria || status || selo || ofertas);

  const select = (key: string, value: string, options: Array<{ value: string; label: string }>, label: string) => (
    <div>
      <span className={labelClass}>{label}</span>
      <select value={value} onChange={(event) => navigate({ [key]: event.target.value })} className={inputClass}>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );

  return (
    <section className="mt-4 rounded-[18px] border border-mk-line bg-white p-4">
      <div className="flex flex-col gap-2 sm:flex-row">
        <form onSubmit={submitSearch} className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-mk-soft" aria-hidden="true" />
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Buscar por nome, SKU ou categoria"
            aria-label="Buscar produto"
            className="h-11 w-full rounded-[12px] border border-mk-line bg-white pl-10 pr-3 text-[15px] outline-none transition-colors focus:border-cobalt-700 focus:ring-2 focus:ring-cobalt-700/15"
          />
        </form>
        <button
          type="button"
          onClick={() => navigate({ q: search.trim() })}
          className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-[12px] bg-cobalt-700 px-5 text-[14px] font-semibold text-white transition-colors hover:bg-cobalt-800"
        >
          Buscar
        </button>
      </div>

      <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {select(
          "categoria",
          categoria,
          [
            { value: "", label: "Todas as categorias" },
            ...categories.map((category) => ({
              value: category.slug,
              label: category.parentSlug ? `— ${category.name}` : category.name,
            })),
          ],
          "Categoria",
        )}
        {select("status", status, STATUS, "Situação")}
        {select("selo", selo, SELOS, "Selo")}
        {select("ofertas", ofertas, OFERTAS, "Ofertas")}
        {select("ordenar", ordenar, ORDENAR, "Ordenar por")}
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-mk-line pt-3">
        <p className="flex items-center gap-2 text-[13px] text-mk-soft">
          <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
          {filtered ? (
            <>
              <strong className="font-semibold text-mk-ink">
                {resultCount} de {total}
              </strong>{" "}
              {resultCount === 1 ? "produto encontrado" : "produtos encontrados"}
            </>
          ) : (
            <>{total} {total === 1 ? "produto cadastrado" : "produtos cadastrados"}</>
          )}
        </p>
        {filtered ? (
          <Link
            href="/admin/produtos"
            className="inline-flex min-h-8 items-center gap-1.5 rounded-[8px] px-2 text-[13px] font-semibold text-cobalt-700 hover:bg-cobalt-50"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
            Limpar filtros
          </Link>
        ) : null}
      </div>
    </section>
  );
}
