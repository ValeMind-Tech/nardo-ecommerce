"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Pause, Play } from "lucide-react";
import { ShoppableVideo } from "@/components/video/ShoppableVideo";
import { useCatalog } from "@/components/catalog/CatalogProvider";
import { useCart } from "@/components/cart/CartProvider";

export function VideoShelf({ ids }: { ids?: string[] }) {
  const track = useRef<HTMLUListElement>(null);
  const [paused, setPaused] = useState(false);
  const { isOpen } = useCart();
  const { feedVideos, productById, videosForProduct } = useCatalog();
  const feed = feedVideos();
  const videos = ids ? ids.flatMap(id => videosForProduct(id).slice(0, 1)) : [...feed].sort((a, b) => Number(b.productId === "nv-008") - Number(a.productId === "nv-008"));

  function scroll(dir: number) {
    const el = track.current!;
    const step = el.children[0]?.clientWidth + 12;
    const end = el.scrollWidth - el.clientWidth;
    const next = el.scrollLeft + dir * step;
    el.scrollTo({
      left: dir > 0 && el.scrollLeft >= end - 2 ? 0 : dir < 0 && el.scrollLeft < 2 ? end : next,
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
    });
  }

  return (
    <section className={`mare-shelf ${ids ? "mini" : "full"}`} aria-label={ids ? "Na vitrine" : "Vitrine em vídeo"}>
      <div className="mare-controls">
        <h2 className="font-display"><Link href="/videos">{ids ? "Na vitrine" : "Vitrine em vídeo"}</Link></h2>
        <button aria-label={paused ? "Reproduzir vídeos" : "Pausar vídeos"} onClick={() => setPaused(!paused)}>{paused ? <Play /> : <Pause />}</button>
        <button aria-label="Vídeo anterior" onClick={() => scroll(-1)}><ArrowLeft /></button>
        <button aria-label="Próximo vídeo" onClick={() => scroll(1)}><ArrowRight /></button>
      </div>
      <ul ref={track} className="nv-shelf-track">
        {videos.map(video => {
          const product = productById(video.productId);
          return product && <li key={video.id}><ShoppableVideo product={product} video={video} gate={!paused && !isOpen} /></li>;
        })}
      </ul>
      {!ids && <div className="mt-3 flex items-center justify-between gap-4 text-sm"><p>Prévias feitas com as fotos dos produtos.</p><Link className="shrink-0 font-bold underline" href="/videos">Ver todos</Link></div>}
    </section>
  );
}
