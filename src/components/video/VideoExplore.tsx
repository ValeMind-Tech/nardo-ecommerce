"use client";

import { useMemo, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronRight, Tag } from "lucide-react";
import { ExploreIcon } from "@/components/video/ExploreIcon";
import { InlineVideo, PreviewChip } from "@/components/video/InlineVideo";
import { useCatalog } from "@/components/catalog/CatalogProvider";
import type { Product, ProductVideo } from "@/lib/catalog-types";
import { responsiveImage, thumbOf, withBasePath } from "@/lib/assets";
import { formatBRL, inCategory } from "@/lib/catalog";

interface Entry {
  video: ProductVideo;
  product: Product;
}

function Avatar({ size = 24 }: { size?: number }) {
  return (
    <img
      src={withBasePath("/brand/logo-nv.webp")}
      alt=""
      width={size}
      height={size}
      className="shrink-0 rounded-full border border-mk-line bg-white object-contain"
      style={{ width: size, height: size }}
    />
  );
}

function Byline({ product }: { product: Product }) {
  return (
    <p className="mt-2 flex min-w-0 items-center gap-2 text-sm font-semibold text-mk-ink">
      <Avatar />
      <span className="truncate">{product.name}</span>
    </p>
  );
}

function PriceStat({ product }: { product: Product }) {
  return (
    <span className="tabular-nums absolute inset-x-0 bottom-0 flex items-center gap-1 bg-gradient-to-t from-black/70 to-transparent px-2.5 pb-2.5 pt-8 text-[13px] font-bold text-white">
      <Tag className="h-3.5 w-3.5" aria-hidden="true" />
      {formatBRL(product.price)}
    </span>
  );
}

/**
 * Miniatura da grade: o vídeo toca sozinho, mudo e em loop, quando 60% dele está na tela.
 * A capa fica por baixo (sai no HTML estático) e o InlineVideo só baixa o vídeo perto da tela.
 */
function Tile({ entry, featured = false }: { entry: Entry; featured?: boolean }) {
  const { video, product } = entry;

  return (
    <li>
      <Link
        href={`/videos?v=${video.id}`}
        aria-label={`Assistir vídeo de ${product.name}, ${formatBRL(product.price)}`}
        className={`relative block overflow-hidden rounded-[20px] bg-cobalt-50 ${featured ? "aspect-video" : "aspect-[3/4]"}`}
      >
        <img
          {...(featured ? { src: withBasePath(thumbOf(video.poster)) } : responsiveImage(video.poster, 720))}
          sizes="(min-width: 640px) 320px, 50vw"
          alt=""
          width={720}
          height={1280}
          loading={featured ? "eager" : "lazy"}
          className={`absolute inset-0 h-full w-full object-cover ${featured ? "scale-110 blur-2xl" : ""}`}
        />
        {featured ? (
          <img
            src={withBasePath(video.poster)}
            alt=""
            width={720}
            height={1280}
            loading="eager"
            className="absolute inset-0 h-full w-full object-contain"
          />
        ) : null}
        <span className="absolute inset-0">
          <InlineVideo video={video} fit={featured ? "contain" : "cover"} poster={false} eager={featured} className="relative h-full w-full" />
        </span>
        {video.source === "preview" ? <PreviewChip className="absolute left-2.5 top-2.5" /> : null}
        <PriceStat product={product} />
      </Link>
      <Byline product={product} />
    </li>
  );
}

/**
 * Grade Explorar. Recebe o departamento ativo (`c` da URL) como dado, sem ler a URL: assim a mesma
 * grade sai pronta no HTML estático (fallback do Suspense) e o celular pinta os vídeos antes do JS.
 */
export function VideoExplore({ category = "" }: { category?: string }) {
  const router = useRouter();
  const pillsRef = useRef<HTMLDivElement>(null);
  const { feedVideos, productById, categories: allCategories } = useCatalog();
  const entries = useMemo<Entry[]>(
    () =>
      feedVideos().flatMap((video) => {
        const product = productById(video.productId);
        return product ? [{ video, product }] : [];
      }),
    [feedVideos, productById],
  );
  const roots = allCategories.filter((c) => !c.parentSlug);
  const categories = roots.filter((c) => entries.some((e) => inCategory(allCategories, e.product.categorySlug, c.slug)));
  const selected = allCategories.find((c) => c.slug === category);
  const activeRoot = selected ? (selected.parentSlug ?? selected.slug) : "";
  const active = categories.some((c) => c.slug === activeRoot) ? activeRoot : "";
  const shown = active ? entries.filter((e) => inCategory(allCategories, e.product.categorySlug, active)) : entries;
  const [featured, ...rest] = shown;

  const pick = (slug: string) => router.replace(slug ? `/videos?c=${slug}` : "/videos", { scroll: false });
  const pill = (on: boolean) =>
    `h-11 shrink-0 rounded-full px-4 text-[15px] font-semibold transition-colors ${
      on ? "bg-cobalt-700 text-white" : "bg-white text-mk-ink hover:bg-mk-action-tint"
    }`;

  return (
    <div className="px-2.5 pb-12 pt-4 sm:px-5 lg:px-8 lg:pt-6">
        <div className="mx-auto max-w-[960px]">
          <h1 className="flex items-center gap-2 text-2xl font-bold text-mk-ink">
            <ExploreIcon active className="h-7 w-7" />
            Explorar
          </h1>
          <p className="mt-1 text-[15px] text-mk-soft">Vídeos dos produtos da loja. Toque num vídeo para ver em tela cheia.</p>

          <div className="mt-3 flex items-center py-1">
            <div ref={pillsRef} role="group" aria-label="Filtrar por departamento" className="nv-shelf-track flex flex-1 gap-2 overflow-x-auto [mask-image:linear-gradient(to_right,#000_calc(100%-40px),transparent)]">
              <button type="button" aria-pressed={!active} onClick={() => pick("")} className={pill(!active)}>
                Todos
              </button>
              {categories.map((c) => (
                <button key={c.slug} type="button" aria-pressed={active === c.slug} onClick={() => pick(c.slug)} className={pill(active === c.slug)}>
                  {c.name}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => pillsRef.current?.scrollBy({ left: 240, behavior: "smooth" })}
              aria-label="Mais departamentos"
              className="ml-2 hidden h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-mk-ink hover:bg-mk-action-tint sm:flex"
            >
              <ChevronRight className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>

          {featured ? (
            <>
              <ul className="mt-3">
                <Tile entry={featured} featured />
              </ul>
              <ul className="premium-discovery mt-5 columns-2 gap-3 sm:columns-3 sm:gap-4">
                {rest.map((e) => (
                  <Tile key={e.video.id} entry={e} />
                ))}
              </ul>
            </>
          ) : (
            <div className="mt-16 text-center">
              <p className="text-lg font-semibold text-mk-ink">Nenhum vídeo nesse departamento ainda</p>
              <button type="button" onClick={() => pick("")} className="mt-4 h-11 rounded-lg bg-mk-ink px-5 font-semibold text-white hover:bg-black">
                Ver todos os vídeos
              </button>
            </div>
          )}
        </div>
    </div>
  );
}
