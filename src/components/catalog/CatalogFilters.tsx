"use client";

import { Fragment, useState, type FormEvent, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronRight } from "lucide-react";
import type { Category, Product, ProductBadge } from "@/lib/catalog-types";
import { BADGE_PARAM, filterProducts, formatBRL, inCategory } from "@/lib/catalog";
import { useCatalog } from "@/components/catalog/CatalogProvider";
import { parseSort, type SortOption } from "@/lib/recommend";

export type CatalogParam = "categoria" | "q" | "ordenar" | "badge" | "ate" | "de";
export type CatalogPatch = Partial<Record<CatalogParam, string>>;

export interface CatalogState {
  category: string;
  q: string;
  sort: SortOption;
  badgeKey: string;
  badge?: ProductBadge;
  /** Preço máximo por unidade (`ate`, inclusivo). */
  max?: number;
  /** Preço mínimo por unidade (`de`, inclusivo). Só existe na URL; a lib não conhece. */
  min?: number;
}

const positive = (raw: string | null) => {
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 ? n : undefined;
};

export function readCatalogState(params: URLSearchParams): CatalogState {
  const badgeKey = params.get("badge") ?? "";
  return {
    category: params.get("categoria") ?? "",
    q: params.get("q") ?? "",
    sort: parseSort(params.get("ordenar")),
    badgeKey,
    badge: BADGE_PARAM[badgeKey],
    max: positive(params.get("ate")),
    min: positive(params.get("de")),
  };
}

export function catalogHref(current: URLSearchParams, patch: CatalogPatch): string {
  const params = new URLSearchParams(current.toString());
  for (const [key, value] of Object.entries(patch)) {
    if (value && !(key === "ordenar" && value === "relevancia")) params.set(key, value);
    else params.delete(key);
  }
  const qs = params.toString();
  return qs ? `/catalogo?${qs}` : "/catalogo";
}

const withMin = (list: Product[], min?: number) => (min ? list.filter((p) => p.price >= min) : list);

/** Resultado final: a lib filtra tudo menos o preço mínimo, que é aplicado aqui. */
export function catalogResults(s: CatalogState, products: readonly Product[], categories: readonly Category[]): Product[] {
  return withMin(filterProducts(products, categories, { categoria: s.category || undefined, q: s.q || undefined, ordenar: s.sort, badge: s.badge, ate: s.max }), s.min);
}

const money = (v: number) => (Number.isInteger(v) ? `R$ ${v}` : formatBRL(v));

export function priceLabel(min?: number, max?: number): string | null {
  if (min && max) return `${money(min)} a ${money(max)}`;
  if (max) return `Até ${money(max)}`;
  if (min) return `Acima de ${money(min)}`;
  return null;
}

const PRICE_BUCKETS: ReadonlyArray<{ min?: number; max?: number }> = [{ max: 20 }, { min: 20, max: 50 }, { min: 50 }];

const BADGE_OPTIONS: ReadonlyArray<{ key: string; label: string; badge: ProductBadge }> = [
  { key: "mais-vendido", label: "Mais vendido", badge: "Mais Vendido" },
  { key: "oferta", label: "Oferta", badge: "Oferta" },
  { key: "novidade", label: "Novidade", badge: "Novidade" },
];

/** Contagens de cada grupo com os outros filtros aplicados, como no Mercado Livre. */
function facetCounts(s: CatalogState, products: readonly Product[], categories: readonly Category[]) {
  const base = { q: s.q || undefined };
  const byCategory = withMin(filterProducts(products, categories, { ...base, badge: s.badge, ate: s.max }), s.min);
  const byBadge = withMin(filterProducts(products, categories, { ...base, categoria: s.category || undefined, ate: s.max }), s.min);
  const byPrice = filterProducts(products, categories, { ...base, categoria: s.category || undefined, badge: s.badge });

  const count = <T,>(list: Product[], pick: (p: Product) => T, value: T) => list.filter((p) => pick(p) === value).length;
  return {
    category: (slug: string) => byCategory.filter((p) => inCategory(categories, p.categorySlug, slug)).length,
    badge: (badge: ProductBadge) => count(byBadge, (p) => p.badge, badge),
    price: (min?: number, max?: number) => byPrice.filter((p) => (!min || p.price >= min) && (!max || p.price <= max)).length,
  };
}

export function CatalogFilters({
  params,
  state,
  touch = false,
}: {
  params: URLSearchParams;
  state: CatalogState;
  /** Alvos de 44px na folha do celular; na lateral do desktop a lista fica densa como no ML. */
  touch?: boolean;
}) {
  const { products, categories } = useCatalog();
  const counts = facetCounts(state, products, categories);
  const row = touch ? "min-h-11" : "min-h-8";
  const shown = <T,>(items: T[], active: (t: T) => boolean, n: (t: T) => number) =>
    items.map((t) => ({ t, active: active(t), n: n(t) })).filter((o) => o.n > 0 || o.active);

  const roots = categories.filter((category) => !category.parentSlug);
  const departments = shown([...roots], (c) => state.category === c.slug, (c) => counts.category(c.slug));
  const prices = shown([...PRICE_BUCKETS], (b) => state.min === b.min && state.max === b.max, (b) => counts.price(b.min, b.max));
  const badges = shown([...BADGE_OPTIONS], (o) => state.badgeKey === o.key, (o) => counts.badge(o.badge));

  return (
    <div className="flex flex-col gap-6">
      {departments.length ? (
        <FilterGroup title="Departamentos">
          {departments.map(({ t: cat, active, n }) => {
            const children = categories
              .filter((category) => category.parentSlug === cat.slug)
              .map((category) => ({ t: category, active: state.category === category.slug, n: counts.category(category.slug) }))
              .filter((child) => child.n > 0 || child.active);
            return (
              <Fragment key={cat.slug}>
                <FilterLink href={catalogHref(params, { categoria: active ? "" : cat.slug })} active={active} count={n} className={row}>
                  {cat.name}
                </FilterLink>
                {children.length ? (
                  <li>
                    <ul className="mb-1 ml-2 border-l border-mk-line pl-1.5">
                      {children.map(({ t: child, active: childActive, n: childCount }) => (
                        <FilterLink
                          key={child.slug}
                          href={catalogHref(params, { categoria: childActive ? "" : child.slug })}
                          active={childActive}
                          count={childCount}
                          className={row}
                        >
                          {child.name}
                        </FilterLink>
                      ))}
                    </ul>
                  </li>
                ) : null}
              </Fragment>
            );
          })}
        </FilterGroup>
      ) : null}

      <FilterGroup title="Preço por unidade">
        {prices.map(({ t: b, active, n }) => (
          <FilterLink
            key={`${b.min}-${b.max}`}
            href={catalogHref(params, active ? { de: "", ate: "" } : { de: b.min ? String(b.min) : "", ate: b.max ? String(b.max) : "" })}
            active={active}
            count={n}
            className={row}
          >
            {priceLabel(b.min, b.max)}
          </FilterLink>
        ))}
        <li>
          <PriceRange key={`${state.min}-${state.max}`} params={params} min={state.min} max={state.max} touch={touch} />
        </li>
      </FilterGroup>

      {badges.length ? (
        <FilterGroup title="Selos">
          {badges.map(({ t: o, active, n }) => (
            <FilterLink key={o.key} href={catalogHref(params, { badge: active ? "" : o.key })} active={active} count={n} className={row}>
              {o.label}
            </FilterLink>
          ))}
        </FilterGroup>
      ) : null}
    </div>
  );
}

function FilterGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="text-[16px] font-semibold leading-5 text-mk-ink">{title}</h2>
      <ul className="mt-2">{children}</ul>
    </section>
  );
}

function FilterLink({
  href,
  active,
  count,
  className,
  children,
}: {
  href: string;
  active: boolean;
  count: number;
  className: string;
  children: ReactNode;
}) {
  return (
    <li>
      <Link
        href={href}
        replace
        scroll={false}
        aria-current={active ? "true" : undefined}
        className={`flex items-center gap-1.5 text-[14px] leading-[18px] hover:text-cobalt-700 ${className} ${
          active ? "font-semibold text-cobalt-700" : "text-mk-ink"
        }`}
      >
        <span>{children}</span>
        <span className="tabular-nums text-mk-soft">({count})</span>
        {active ? <span className="sr-only">, filtro aplicado, toque para remover</span> : null}
      </Link>
    </li>
  );
}

function PriceRange({ params, min, max, touch }: { params: URLSearchParams; min?: number; max?: number; touch: boolean }) {
  const [lo, setLo] = useState(min ? String(min) : "");
  const [hi, setHi] = useState(max ? String(max) : "");
  const router = useRouter();

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const a = positive(lo.replace(",", "."));
    const b = positive(hi.replace(",", "."));
    const [from, to] = a && b && a > b ? [b, a] : [a, b];
    router.replace(catalogHref(params, { de: from ? String(from) : "", ate: to ? String(to) : "" }), { scroll: false });
  }

  const field = `w-full min-w-0 rounded-[4px] border border-[#bfbfbf] bg-white px-2.5 text-[14px] text-mk-ink placeholder:text-mk-soft focus:border-cobalt-700 focus:outline-none ${
    touch ? "h-11" : "h-9"
  }`;

  return (
    <form onSubmit={submit} className="mt-2 flex items-center gap-1.5" aria-label="Faixa de preço">
      <label className="sr-only" htmlFor={`preco-min-${touch ? "m" : "d"}`}>
        Preço mínimo em reais
      </label>
      <input id={`preco-min-${touch ? "m" : "d"}`} inputMode="decimal" placeholder="Mínimo" value={lo} onChange={(e) => setLo(e.target.value)} className={field} />
      <span aria-hidden="true" className="text-mk-soft">
        a
      </span>
      <label className="sr-only" htmlFor={`preco-max-${touch ? "m" : "d"}`}>
        Preço máximo em reais
      </label>
      <input id={`preco-max-${touch ? "m" : "d"}`} inputMode="decimal" placeholder="Máximo" value={hi} onChange={(e) => setHi(e.target.value)} className={field} />
      <button
        type="submit"
        aria-label="Aplicar faixa de preço"
        className={`flex shrink-0 items-center justify-center rounded-full bg-mk-action-tint text-cobalt-700 transition-colors hover:bg-cobalt-100 ${touch ? "h-11 w-11" : "h-9 w-9"}`}
      >
        <ChevronRight className="h-5 w-5" aria-hidden="true" />
      </button>
    </form>
  );
}
