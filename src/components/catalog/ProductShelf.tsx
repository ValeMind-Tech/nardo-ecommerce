"use client";

import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { ProductCard } from "@/components/catalog/ProductCard";
import type { Product } from "@/data/products";

interface ShelfProps {
  title: string;
  /** Por que esta prateleira aparece. */
  reason?: string;
  href?: string;
  /** Aceito por compatibilidade: toda prateleira agora é um painel branco sobre o chão cinza. */
  tone?: "light" | "tint";
  itemCount: number;
  /** "divided" separa os itens com linha de 1px (cards de produto); "gap" deixa um respiro entre eles. */
  layout?: "gap" | "divided";
  /** Os itens <li> da trilha. */
  children: ReactNode;
}

export function ProductShelf({ products, ...rest }: Omit<ShelfProps, "itemCount" | "children" | "layout"> & { products: Product[] }) {
  return (
    <Shelf {...rest} layout="divided" itemCount={products.length}>
      {products.map((product, i) => (
        <li
          key={product.id}
          className="flex w-[calc(100cqw/2.25)] shrink-0 snap-start border-l border-mk-line first:border-l-0 sm:w-[calc(100cqw/3.3)] lg:w-[calc(100cqw/5)]"
        >
          <ProductCard product={product} compact eager={i < 5} frame="flat" />
        </li>
      ))}
    </Shelf>
  );
}

const CHEVRON =
  "absolute top-1/2 z-[3] hidden h-14 w-14 -translate-y-1/2 items-center justify-center rounded-full bg-white text-cobalt-700 shadow-[0_1px_4px_rgb(0_0_0/0.2)] transition-shadow duration-300 hover:shadow-[0_4px_12px_rgb(0_0_0/0.22)] disabled:pointer-events-none disabled:opacity-0 lg:flex";

export function Shelf({ title, reason, href, itemCount, layout = "gap", children }: ShelfProps) {
  const headingId = useId();
  const trackRef = useRef<HTMLUListElement>(null);
  const [edges, setEdges] = useState({ start: true, end: false });

  const measure = useCallback(() => {
    const el = trackRef.current;
    if (!el) return;
    setEdges({ start: el.scrollLeft <= 4, end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 4 });
  }, []);

  useEffect(() => {
    measure();
    const el = trackRef.current;
    if (!el) return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [measure, itemCount]);

  const page = (dir: 1 | -1) => {
    const el = trackRef.current;
    if (!el) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollBy({ left: dir * el.clientWidth * 0.9, behavior: reduce ? "auto" : "smooth" });
  };

  if (itemCount === 0) return null;

  return (
    <section aria-labelledby={headingId} className="nv-container py-2 sm:py-3">
      <div className="mk-panel px-4 pb-4 pt-4 sm:px-5 sm:pb-5">
        <div className="flex items-baseline gap-x-4 gap-y-1">
          <div className="min-w-0 flex-1">
            <h2 id={headingId} className="text-[18px] font-semibold leading-6 text-mk-ink sm:text-[20px]">
              {title}
            </h2>
            {reason ? <p className="mt-0.5 text-[13px] leading-[18px] text-mk-soft">{reason}</p> : null}
          </div>
          {href ? (
            <Link
              href={href}
              className="-my-3 inline-flex min-h-11 shrink-0 items-center text-[14px] font-semibold text-cobalt-700 hover:text-cobalt-900 hover:underline"
            >
              Ver todos
              <span className="sr-only"> em {title}</span>
            </Link>
          ) : null}
        </div>

        <div className="relative mt-3">
          <div className="@container -mx-4 sm:mx-0">
            <ul
              ref={trackRef}
              onScroll={measure}
              className={`nv-shelf-track flex snap-x snap-mandatory overflow-x-auto px-4 scroll-px-4 sm:px-0 sm:scroll-px-0 ${layout === "gap" ? "gap-3" : ""}`}
            >
              {children}
            </ul>
          </div>
          <button type="button" onClick={() => page(-1)} disabled={edges.start} aria-label={`Anteriores em ${title}`} className={`${CHEVRON} -left-12`}>
            <ChevronLeft className="h-6 w-6" aria-hidden="true" />
          </button>
          <button type="button" onClick={() => page(1)} disabled={edges.end} aria-label={`Próximos em ${title}`} className={`${CHEVRON} -right-12`}>
            <ChevronRight className="h-6 w-6" aria-hidden="true" />
          </button>
        </div>
      </div>
    </section>
  );
}
