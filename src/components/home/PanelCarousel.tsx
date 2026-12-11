"use client";

import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";

interface PanelCarouselProps {
  title: string;
  /** Linha curta que diz por que a prateleira aparece. */
  reason?: string;
  href?: string;
  linkLabel?: string;
  itemCount: number;
  className?: string;
  /** Os itens <li> da trilha, cada um com a própria largura em cqw. */
  children: ReactNode;
}

const arrow =
  "absolute top-1/2 z-10 hidden h-14 w-14 -translate-y-1/2 items-center justify-center rounded-full bg-white text-cobalt-700 shadow-[0_2px_6px_rgb(0_0_0/0.18)] transition-[opacity,transform] hover:scale-105 sm:flex";

/** Painel branco com título, "Ver todos" e carrossel horizontal; setas redondas na borda, como no Mercado Livre. */
export function PanelCarousel({ title, reason, href, linkLabel = "Ver todos", itemCount, className = "", children }: PanelCarouselProps) {
  const headingId = useId();
  const trackRef = useRef<HTMLUListElement>(null);
  const [edges, setEdges] = useState({ start: true, end: true });

  const measure = useCallback(() => {
    const el = trackRef.current;
    if (!el) return;
    setEdges({ start: el.scrollLeft <= 4, end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 4 });
  }, []);

  useEffect(() => {
    measure();
    const el = trackRef.current;
    if (!el) return;
    // Observa também os itens: fotos e fontes mudam a largura da trilha sem mudar a do painel.
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    for (const item of el.children) ro.observe(item);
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
    <section aria-labelledby={headingId} className={`mk-panel px-3 py-4 sm:px-5 sm:py-5 ${className}`}>
      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-0.5">
        <h2 id={headingId} className="text-[18px] font-semibold leading-tight text-mk-ink lg:text-[20px]">
          {title}
        </h2>
        {href ? (
          <Link href={href} className="ml-auto -my-3 inline-flex min-h-11 items-center text-[14px] text-cobalt-700 hover:underline lg:ml-0">
            {linkLabel}
            <span className="sr-only">: {title}</span>
          </Link>
        ) : null}
        {reason ? <p className="w-full text-[13px] text-mk-soft">{reason}</p> : null}
      </div>

      <div className="relative mt-3 @container lg:mt-4">
        <ul ref={trackRef} onScroll={measure} className="nv-shelf-track relative flex snap-x snap-mandatory gap-3 overflow-x-auto pb-1">
          {children}
        </ul>
        <button
          type="button"
          onClick={() => page(-1)}
          tabIndex={edges.start ? -1 : 0}
          aria-hidden={edges.start}
          aria-label={`Anteriores em ${title}`}
          className={`${arrow} -left-4 lg:-left-12 ${edges.start ? "pointer-events-none opacity-0" : "opacity-100"}`}
        >
          <ChevronLeft className="h-6 w-6" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => page(1)}
          tabIndex={edges.end ? -1 : 0}
          aria-hidden={edges.end}
          aria-label={`Próximos em ${title}`}
          className={`${arrow} -right-4 lg:-right-12 ${edges.end ? "pointer-events-none opacity-0" : "opacity-100"}`}
        >
          <ChevronRight className="h-6 w-6" aria-hidden="true" />
        </button>
      </div>
    </section>
  );
}
