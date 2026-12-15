"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Play } from "lucide-react";
import type { ProductVideo } from "@/lib/catalog-types";
import { responsiveImage, withBasePath } from "@/lib/assets";

export function useMediaQuery(query: string): boolean {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const mql = window.matchMedia(query);
      mql.addEventListener("change", onChange);
      return () => mql.removeEventListener("change", onChange);
    },
    [query],
  );
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(query).matches,
    () => false,
  );
}

export const useReducedMotion = () => useMediaQuery("(prefers-reduced-motion: reduce)");

const FIT = { cover: "object-cover", contain: "object-contain" } as const;

interface InlineVideoProps {
  video: ProductVideo;
  /** Condição extra do chamador (hover no card, item ativo do feed); soma-se à visibilidade. */
  gate?: boolean;
  muted?: boolean;
  fit?: keyof typeof FIT;
  /** Carrega antes de entrar na tela (próximo item do feed, que o observer não enxerga dentro do scroller). */
  eager?: boolean;
  /** false quando o chamador já mostra a foto por baixo (card). */
  poster?: boolean;
  /** Toque no vídeo pausa e retoma; com autoplay bloqueado ele espera esse toque. */
  manual?: boolean;
  label?: string;
  /** Largura da capa na tela (atributo sizes); sem ele a capa sai sempre na resolução cheia. */
  sizes?: string;
  /** Capa do primeiro vídeo da dobra: carrega cedo, é o maior elemento da tela. */
  priority?: boolean;
  onSoundBlocked?: () => void;
  className?: string;
}

export function InlineVideo({
  video,
  gate = true,
  muted = true,
  fit = "cover",
  eager = false,
  poster = true,
  manual = false,
  label,
  priority = false,
  sizes,
  onSoundBlocked,
  className = "relative h-full w-full",
}: InlineVideoProps) {
  const ref = useRef<HTMLVideoElement>(null);
  const [seen, setSeen] = useState(false);
  const near = seen || eager;
  const [visible, setVisible] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const soundBlockedRef = useRef(onSoundBlocked);
  useEffect(() => {
    soundBlockedRef.current = onSoundBlocked;
  });
  const [choice, setChoice] = useState<"auto" | "play" | "pause">("auto");

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const nearIO = new IntersectionObserver(([e]) => e.isIntersecting && setSeen(true), { rootMargin: "400px" });
    const visibleIO = new IntersectionObserver(([e]) => setVisible(e.intersectionRatio >= 0.25), { threshold: [0, 0.25] });
    nearIO.observe(el);
    visibleIO.observe(el);
    return () => {
      nearIO.disconnect();
      visibleIO.disconnect();
    };
  }, []);

  useEffect(() => {
    if (ref.current) ref.current.muted = muted;
  }, [muted]);

  // Decisão da loja: o vídeo é o produto, então toca sozinho mesmo com movimento reduzido no aparelho.
  const autoplay = choice === "auto" && !blocked;
  const shouldPlay = near && visible && gate && (choice === "play" || autoplay);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (!shouldPlay) {
      el.pause();
      return;
    }
    el.play().catch((err: DOMException) => {
      if (err.name !== "NotAllowedError") return;
      if (!el.muted) {
        el.muted = true;
        soundBlockedRef.current?.();
        el.play().catch(() => setBlocked(true));
      } else {
        setBlocked(true);
      }
    });
  }, [shouldPlay]);

  const toggle = () => {
    if (playing) {
      setChoice("pause");
      return;
    }
    setChoice("play");
    // iOS só aceita play() dentro do próprio gesto, antes do efeito rodar.
    ref.current?.play().catch(() => {});
  };

  const showPlayIcon = !playing && !autoplay;

  return (
    <div className={className}>
      {poster ? (
        <img
          {...(sizes ? { ...responsiveImage(video.poster, 720), sizes } : { src: withBasePath(video.poster) })}
          alt=""
          loading={priority ? "eager" : "lazy"}
          fetchPriority={priority ? "high" : undefined}
          width={720}
          height={1280}
          className={`absolute inset-0 h-full w-full ${FIT[fit]}`}
        />
      ) : null}
      <video
        ref={ref}
        src={near ? withBasePath(video.src) : undefined}
        muted
        loop
        playsInline
        width={720}
        height={1280}
        preload={near ? "metadata" : "none"}
        aria-label={label}
        aria-hidden={label ? undefined : true}
        onPlaying={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        className={`absolute inset-0 h-full w-full ${FIT[fit]} transition-opacity duration-500 ease-[var(--ease-glaze)] ${playing ? "opacity-100" : "opacity-0"}`}
      />
      {!manual && showPlayIcon ? (
        <span aria-hidden="true" className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-cobalt-950/70 text-white backdrop-blur-sm">
            <Play className="ml-0.5 h-5 w-5 fill-white" />
          </span>
        </span>
      ) : null}
      {manual ? (
        <button
          type="button"
          onClick={toggle}
          aria-label={playing ? "Pausar vídeo" : "Reproduzir vídeo"}
          className="group/play absolute inset-0 flex items-center justify-center focus-visible:outline-offset-[-4px]"
        >
          {showPlayIcon ? (
            <span className="flex h-16 w-16 items-center justify-center rounded-full bg-cobalt-950/75 text-white backdrop-blur-sm transition-colors group-hover/play:bg-cobalt-900">
              <Play className="ml-1 h-7 w-7 fill-white" aria-hidden="true" />
            </span>
          ) : null}
        </button>
      ) : null}
    </div>
  );
}

const CHIP_TONE = {
  dark: "bg-cobalt-950/80 text-white backdrop-blur-sm",
  light: "bg-white/95 text-cobalt-950",
} as const;

export function PreviewChip({ tone = "dark", className = "" }: { tone?: keyof typeof CHIP_TONE; className?: string }) {
  return (
    <span
      title="Vídeo montado com a foto do produto até a loja gravar o vídeo real"
      className={`rounded-[4px] px-2 py-1 text-[11px] font-bold leading-none ${CHIP_TONE[tone]} ${className}`}
    >
      Prévia
    </span>
  );
}
