"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ChevronDown, ChevronUp, Heart, Send, Volume2, VolumeX, X } from "lucide-react";
import { useCart } from "@/components/cart/CartProvider";
import { useCatalog } from "@/components/catalog/CatalogProvider";
import { useShopper } from "@/components/shopper/ShopperProvider";
import { InlineVideo, PreviewChip, useReducedMotion } from "@/components/video/InlineVideo";
import type { Product, ProductVideo } from "@/lib/catalog-types";
import { withBasePath } from "@/lib/assets";
import { formatBRL } from "@/lib/catalog";

interface FeedEntry {
  video: ProductVideo;
  product: Product;
}

const KEY_STEP: Record<string, number> = { ArrowDown: 1, j: 1, ArrowUp: -1, k: -1 };

const railButton =
  "flex flex-col items-center gap-1 text-[11px] font-semibold text-white [text-shadow:0_1px_2px_rgb(10_28_78/0.6)]";
const railIcon =
  "flex h-12 w-12 items-center justify-center rounded-full bg-cobalt-950/55 backdrop-blur-sm transition-colors group-hover/rail:bg-cobalt-900";

function FeedItem({
  entry,
  index,
  active,
  preload,
  muted,
  onToggleSound,
  onSoundBlocked,
  onNotice,
}: {
  entry: FeedEntry;
  index: number;
  active: boolean;
  preload: boolean;
  muted: boolean;
  onToggleSound: () => void;
  onSoundBlocked: () => void;
  onNotice: (text: string) => void;
}) {
  const { video, product } = entry;
  const { addItem } = useCart();
  const { saved, toggleSaved } = useShopper();
  const isSaved = saved.includes(product.id);
  const variant = product.variants[0] ?? "Padrão";
  const qty = product.minSuggestedQty ?? 1;
  const href = `/produto/${product.slug}`;

  const share = async () => {
    const url = new URL(withBasePath(href), window.location.origin).href;
    if (navigator.share) {
      try {
        await navigator.share({ title: product.name, url });
      } catch {
        // Cancelar a janela de compartilhar não é erro para mostrar.
      }
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      onNotice("Link do produto copiado");
    } catch {
      onNotice("Não deu para copiar o link");
    }
  };

  return (
    <article
      data-index={index}
      aria-label={product.name}
      className="flex h-full snap-start snap-always justify-center lg:py-4"
    >
      <div className="relative h-full w-full overflow-hidden bg-cobalt-950 lg:aspect-[9/16] lg:w-auto lg:rounded-tile">
        <InlineVideo
          video={video}
          gate={active}
          eager={preload}
          muted={muted}
          manual
          label={`Vídeo de ${product.name}`}
          onSoundBlocked={onSoundBlocked}
          className="absolute inset-0"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-3/5 bg-gradient-to-t from-cobalt-950/95 via-cobalt-950/50 to-transparent"
        />

        <div className="pointer-events-none absolute inset-x-0 bottom-0 flex flex-col gap-4 p-4 pb-5">
          <div className="flex items-end gap-3">
            <div className="min-w-0 flex-1 text-white">
              {video.source === "preview" ? <PreviewChip tone="light" className="inline-block" /> : null}
              <h2 className="mt-2 line-clamp-2 font-display text-[1.35rem] font-extrabold leading-tight">{product.name}</h2>
              <p className="mt-2 flex flex-wrap items-baseline gap-x-2">
                <span className="tabular-nums text-[1.6rem] font-extrabold leading-none">{formatBRL(product.price)}</span>
                {product.compareAtPrice ? (
                  <s className="tabular-nums text-sm text-cobalt-200">{formatBRL(product.compareAtPrice)}</s>
                ) : null}
              </p>
              <p className="tabular-nums mt-1 text-[13px] text-cobalt-100">
                {product.unitLabel} · entra com {qty} un.{product.variants.length > 1 ? `, ${variant}` : ""}
              </p>
            </div>

            <div className="pointer-events-auto flex shrink-0 flex-col gap-3">
              <button
                type="button"
                onClick={() => toggleSaved(product.id)}
                aria-pressed={isSaved}
                aria-label={isSaved ? `Tirar ${product.name} da minha lista` : `Salvar ${product.name} na minha lista`}
                className={`group/rail ${railButton}`}
              >
                <span className={railIcon}>
                  <Heart className={`h-6 w-6 ${isSaved ? "fill-white" : ""}`} aria-hidden="true" />
                </span>
                {isSaved ? "Salvo" : "Salvar"}
              </button>
              <button type="button" onClick={share} aria-label={`Enviar ${product.name}`} className={`group/rail ${railButton}`}>
                <span className={railIcon}>
                  <Send className="h-[22px] w-[22px]" aria-hidden="true" />
                </span>
                Enviar
              </button>
              <button
                type="button"
                onClick={onToggleSound}
                aria-pressed={!muted}
                aria-label={muted ? "Ligar o som dos vídeos" : "Desligar o som dos vídeos"}
                className={`group/rail ${railButton}`}
              >
                <span className={railIcon}>
                  {muted ? <VolumeX className="h-6 w-6" aria-hidden="true" /> : <Volume2 className="h-6 w-6" aria-hidden="true" />}
                </span>
                Som
              </button>
            </div>
          </div>

          <div className="pointer-events-auto flex gap-2">
            <button
              type="button"
              onClick={() => addItem(product, variant, qty)}
              disabled={!product.inStock}
              className="flex h-12 flex-1 items-center justify-center rounded-tile bg-gold-500 px-4 text-[15px] font-bold text-cobalt-950 shadow-[inset_0_1px_0_rgb(255_255_255/0.35)] transition-[background-color,transform] duration-150 ease-out enabled:hover:bg-gold-300 enabled:active:scale-[0.97] disabled:opacity-60"
            >
              {product.inStock ? "Adicionar ao pedido" : "Sem estoque"}
            </button>
            <Link
              href={href}
              className="flex h-12 shrink-0 items-center justify-center rounded-tile border border-white/30 px-4 text-[15px] font-semibold text-white transition-colors hover:border-white hover:bg-white/10"
            >
              Ver produto
            </Link>
          </div>
        </div>
      </div>
    </article>
  );
}

export function VideoFeed() {
  const params = useSearchParams();
  const { isOpen: cartOpen } = useCart();
  const { feedVideos, productById } = useCatalog();
  const reduced = useReducedMotion();
  const entries = useMemo<FeedEntry[]>(
    () =>
      feedVideos().flatMap((video) => {
        const product = productById(video.productId);
        return product ? [{ video, product }] : [];
      }),
    [feedVideos, productById],
  );
  const listRef = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(() => Math.max(0, entries.findIndex((e) => e.video.id === params.get("v"))));
  const [muted, setMuted] = useState(true);
  const [notice, setNotice] = useState("");

  const itemAt = (i: number) => listRef.current?.querySelector<HTMLElement>(`[data-index="${i}"]`);

  useLayoutEffect(() => {
    const el = itemAt(active);
    if (el && listRef.current) listRef.current.scrollTop = el.offsetTop;
    // Só no carregamento: depois disso quem manda é a rolagem.
  }, []);

  useEffect(() => {
    const root = listRef.current;
    if (!root) return;
    const io = new IntersectionObserver(
      (records) => {
        for (const r of records) {
          if (r.intersectionRatio >= 0.6) setActive(Number((r.target as HTMLElement).dataset.index));
        }
      },
      { root, threshold: 0.6 },
    );
    root.querySelectorAll("[data-index]").forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [entries]);

  useEffect(() => {
    const id = entries[active]?.video.id;
    if (!id) return;
    const url = new URL(window.location.href);
    if (url.searchParams.get("v") === id) return;
    url.searchParams.set("v", id);
    // replaceState em vez de router.replace: o Next sincroniza useSearchParams sem buscar a página de novo a cada vídeo.
    window.history.replaceState(window.history.state, "", url);
  }, [active, entries]);

  const go = useCallback(
    (i: number) => {
      const el = itemAt(Math.min(entries.length - 1, Math.max(0, i)));
      listRef.current?.scrollTo({ top: el?.offsetTop ?? 0, behavior: reduced ? "auto" : "smooth" });
    },
    [entries.length, reduced],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (cartOpen || e.altKey || e.ctrlKey || e.metaKey) return;
      const t = e.target as HTMLElement;
      if (t.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName)) return;
      const step = KEY_STEP[e.key];
      if (!step) return;
      e.preventDefault();
      go(active + step);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [active, cartOpen, go]);

  useEffect(() => {
    if (!notice) return;
    const t = window.setTimeout(() => setNotice(""), 2400);
    return () => window.clearTimeout(t);
  }, [notice]);

  const toggleSound = useCallback(() => setMuted((m) => !m), []);
  const soundBlocked = useCallback(() => setMuted(true), []);

  if (entries.length === 0) {
    return (
      <div className="nv-container py-20 text-center">
        <h1 className="font-display text-3xl font-extrabold text-cobalt-900">Ainda não tem vídeo por aqui</h1>
        <p className="mt-3 text-ink-soft">Os vídeos da loja aparecem aqui assim que forem publicados.</p>
        <Link
          href="/catalogo"
          className="mt-6 inline-flex h-12 items-center rounded-tile bg-cobalt-900 px-6 font-semibold text-white hover:bg-cobalt-700"
        >
          Ver o catálogo
        </Link>
      </div>
    );
  }

  return (
    <div className="nv-feed relative bg-black lg:bg-mk-ground">
      <h1 className="sr-only">Vídeos da loja</h1>
      <Link
        href="/videos"
        aria-label="Fechar e voltar para Explorar"
        className="absolute left-4 top-4 z-20 flex h-11 w-11 items-center justify-center rounded-full bg-black/45 text-white backdrop-blur-sm transition-colors hover:bg-black/70 lg:border lg:border-mk-line lg:bg-white lg:text-mk-ink lg:backdrop-blur-none lg:hover:bg-mk-action-tint"
      >
        <X className="h-6 w-6" aria-hidden="true" />
      </Link>
      <div ref={listRef} className="nv-feed-track h-full snap-y snap-mandatory overflow-y-auto overscroll-contain">
        {entries.map((entry, i) => (
          <FeedItem
            key={entry.video.id}
            entry={entry}
            index={i}
            active={i === active}
            preload={Math.abs(i - active) <= 1}
            muted={muted}
            onToggleSound={toggleSound}
            onSoundBlocked={soundBlocked}
            onNotice={setNotice}
          />
        ))}
      </div>
      <div className="absolute right-8 top-1/2 hidden -translate-y-1/2 flex-col gap-2 lg:flex">
        <button
          type="button"
          onClick={() => go(active - 1)}
          disabled={active === 0}
          aria-label="Vídeo anterior"
          className="flex h-12 w-12 items-center justify-center rounded-full border border-mk-line bg-white text-mk-ink transition-colors hover:bg-mk-action-tint disabled:opacity-35"
        >
          <ChevronUp className="h-6 w-6" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => go(active + 1)}
          disabled={active === entries.length - 1}
          aria-label="Próximo vídeo"
          className="flex h-12 w-12 items-center justify-center rounded-full border border-mk-line bg-white text-mk-ink transition-colors hover:bg-mk-action-tint disabled:opacity-35"
        >
          <ChevronDown className="h-6 w-6" aria-hidden="true" />
        </button>
      </div>
      <p
        role="status"
        className={`pointer-events-none absolute left-1/2 top-4 -translate-x-1/2 rounded-tile bg-white px-4 py-2 text-sm font-semibold text-cobalt-950 shadow-lg transition-opacity ${notice ? "opacity-100" : "opacity-0"}`}
      >
        {notice}
      </p>
    </div>
  );
}
