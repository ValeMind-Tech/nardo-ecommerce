"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { Maximize2, Play, Volume2, VolumeX } from "lucide-react";
import { InlineVideo, PreviewChip } from "@/components/video/InlineVideo";
import type { ProductVideo } from "@/lib/catalog-types";
import { thumbOf, withBasePath } from "@/lib/assets";
import { formatDuration, type MediaItem } from "@/lib/videos";

const mediaLabel = (item: MediaItem) => (item.kind === "video" ? "vídeo" : "foto");
const mediaKey = (item: MediaItem) => (item.kind === "video" ? item.video.id : item.src);

function VideoSlide({
  video,
  active,
  muted,
  onToggleSound,
  onSoundBlocked,
  productName,
  priority,
}: {
  video: ProductVideo;
  active: boolean;
  priority: boolean;
  muted: boolean;
  onToggleSound: () => void;
  onSoundBlocked: () => void;
  productName: string;
}) {
  return (
    <>
      <InlineVideo
        video={video}
        gate={active}
        muted={muted}
        fit={video.source === "preview" ? "cover" : "contain"}
        manual
        priority={priority}
        label={`Vídeo de ${productName}`}
        onSoundBlocked={onSoundBlocked}
        className="absolute inset-0"
      />
      {video.source === "preview" ? <PreviewChip className="absolute right-3 top-3" /> : null}
      <Link
        href={`/videos?v=${video.id}`}
        className="absolute bottom-3 right-16 flex h-11 items-center gap-1.5 rounded-full bg-black/60 px-3.5 text-[13px] font-semibold text-white transition-colors hover:bg-black/80"
      >
        <Maximize2 className="h-4 w-4" aria-hidden="true" />
        Tela cheia
      </Link>
      <button
        type="button"
        onClick={onToggleSound}
        aria-pressed={!muted}
        aria-label={muted ? "Ligar o som" : "Desligar o som"}
        className="absolute bottom-3 right-3 flex h-11 w-11 items-center justify-center rounded-full bg-black/60 text-white transition-colors hover:bg-black/80"
      >
        {muted ? <VolumeX className="h-5 w-5" aria-hidden="true" /> : <Volume2 className="h-5 w-5" aria-hidden="true" />}
      </button>
    </>
  );
}

function Thumb({ item }: { item: MediaItem }) {
  if (item.kind === "image") {
    return <img src={withBasePath(item.src)} alt="" width={56} height={56} className="h-full w-full object-cover" />;
  }
  return (
    <>
      <img src={withBasePath(thumbOf(item.video.poster))} alt="" width={56} height={56} className="h-full w-full object-cover" />
      <span className="absolute inset-0 flex items-center justify-center bg-black/15">
        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-black/65">
          <Play className="ml-0.5 h-3 w-3 fill-white text-white" aria-hidden="true" />
        </span>
      </span>
      <span className="tabular-nums absolute bottom-0.5 right-0.5 rounded-[2px] bg-black/75 px-1 text-[10px] font-semibold leading-[14px] text-white">
        {formatDuration(item.video.durationSec)}
      </span>
    </>
  );
}

/**
 * Galeria da página de produto. No celular é uma faixa de deslizar com contador;
 * a partir do tablet ganha miniaturas, e no desktop elas viram a coluna à esquerda, como no Mercado Livre.
 */
export function ProductGallery({ media, productName }: { media: MediaItem[]; productName: string }) {
  const trackRef = useRef<HTMLUListElement>(null);
  const [index, setIndex] = useState(0);
  const [muted, setMuted] = useState(true);

  const onScroll = () => {
    const el = trackRef.current;
    if (el) setIndex(Math.round(el.scrollLeft / el.clientWidth));
  };

  // Troca instantânea, como nas miniaturas do Mercado Livre: com hover, uma rolagem suave ficaria arrastando.
  const show = (i: number) => {
    const el = trackRef.current;
    if (!el) return;
    setIndex(i);
    el.scrollTo({ left: i * el.clientWidth, behavior: "auto" });
  };

  return (
    <div className="flex min-w-0 flex-col gap-3 lg:flex-row lg:items-start lg:gap-4">
      <div className="relative order-1 w-full min-w-0 overflow-hidden bg-white sm:rounded-[4px] lg:order-2 lg:mx-auto lg:max-w-[540px]">
        <ul
          ref={trackRef}
          onScroll={onScroll}
          aria-label={`Fotos e vídeos de ${productName}`}
          className="nv-shelf-track flex snap-x snap-mandatory overflow-x-auto"
        >
          {media.map((item, i) => (
            <li
              key={mediaKey(item)}
              aria-label={`${i + 1} de ${media.length}, ${mediaLabel(item)}`}
              className={`relative aspect-square w-full shrink-0 snap-center ${item.kind === "video" ? "bg-black" : "bg-white"}`}
            >
              {item.kind === "video" ? (
                <VideoSlide
                  video={item.video}
                  active={i === index}
                  priority={i === 0}
                  muted={muted}
                  onToggleSound={() => setMuted((m) => !m)}
                  onSoundBlocked={() => setMuted(true)}
                  productName={productName}
                />
              ) : (
                <img
                  src={withBasePath(item.src)}
                  alt={item.alt}
                  width={900}
                  height={900}
                  fetchPriority={i === 0 ? "high" : "auto"}
                  className="h-full w-full object-cover"
                />
              )}
            </li>
          ))}
        </ul>
        {media.length > 1 ? (
          <span
            aria-hidden="true"
            className="tabular-nums pointer-events-none absolute bottom-3 left-3 rounded-full bg-black/60 px-2.5 py-1 text-xs font-semibold text-white sm:hidden"
          >
            {index + 1}/{media.length}
          </span>
        ) : null}
      </div>

      {media.length > 1 ? (
        <div role="group" aria-label="Escolher foto ou vídeo" className="order-2 hidden gap-2 sm:flex lg:order-1 lg:flex-col">
          {media.map((item, i) => (
            <button
              key={mediaKey(item)}
              type="button"
              onClick={() => show(i)}
              onMouseEnter={() => show(i)}
              aria-current={i === index ? "true" : undefined}
              aria-label={`Ver ${mediaLabel(item)}${item.kind === "video" ? ` de ${formatDuration(item.video.durationSec)}${item.video.source === "preview" ? " (prévia)" : ""}` : ""}`}
              className="relative h-14 w-14 shrink-0 overflow-hidden rounded-[4px] border border-mk-line bg-white transition-colors hover:border-cobalt-700 aria-[current=true]:border-2 aria-[current=true]:border-cobalt-700"
            >
              <Thumb item={item} />
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
