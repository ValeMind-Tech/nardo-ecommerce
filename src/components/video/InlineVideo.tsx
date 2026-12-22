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

const NEAR_MARGIN = "400px";
const RELEASE_MARGIN = "1200px";

interface PlaybackScore {
  ratio: number;
  distance: number;
}

interface PlaybackEntry {
  score: () => PlaybackScore;
  allow: (value: boolean) => void;
}

interface PlaybackRegistration {
  update: () => void;
  dispose: () => void;
}

/**
 * Um vídeo ambiente (card, grade, vitrine) toca por vez na página: o mais visível e mais perto do
 * centro da tela ganha a vez. O feed e a galeria do produto têm um único candidato por vez, então
 * continuam tocando normalmente. Isso evita vários decodificadores e downloads simultâneos no celular.
 */
const playbackEntries = new Map<symbol, PlaybackEntry>();
let playbackOwner: symbol | null = null;

function pickPlaybackOwner(): symbol | null {
  let best: symbol | null = null;
  let bestScore: PlaybackScore | null = null;
  for (const [id, entry] of playbackEntries) {
    const score = entry.score();
    if (
      !bestScore ||
      score.ratio > bestScore.ratio + 0.02 ||
      (Math.abs(score.ratio - bestScore.ratio) <= 0.02 && score.distance < bestScore.distance - 0.01)
    ) {
      best = id;
      bestScore = score;
    }
  }
  if (playbackOwner !== null && best !== null && best !== playbackOwner) {
    const current = playbackEntries.get(playbackOwner);
    const top = playbackEntries.get(best);
    if (current && top) {
      const currentScore = current.score();
      const topScore = top.score();
      if (Math.abs(currentScore.ratio - topScore.ratio) <= 0.02 && Math.abs(currentScore.distance - topScore.distance) <= 0.01) {
        best = playbackOwner;
      }
    }
  }
  return best;
}

function syncPlaybackOwner(): void {
  const next = pickPlaybackOwner();
  if (next === playbackOwner) return;
  const previous = playbackOwner;
  playbackOwner = next;
  if (previous !== null) playbackEntries.get(previous)?.allow(false);
  if (next !== null) playbackEntries.get(next)?.allow(true);
}

function registerPlayback(entry: PlaybackEntry): PlaybackRegistration {
  const id = Symbol("inline-video");
  playbackEntries.set(id, entry);
  syncPlaybackOwner();
  return {
    update: syncPlaybackOwner,
    dispose: () => {
      if (!playbackEntries.delete(id)) return;
      if (playbackOwner === id) {
        playbackOwner = null;
        syncPlaybackOwner();
      }
    },
  };
}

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
  const [near, setNear] = useState(false);
  const canLoad = near || eager;
  const [visible, setVisible] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [slot, setSlot] = useState(false);
  const metricsRef = useRef<PlaybackScore>({ ratio: 0, distance: 0 });
  const playbackRef = useRef<PlaybackRegistration | null>(null);
  const wasLoadedRef = useRef(false);
  const soundBlockedRef = useRef(onSoundBlocked);
  useEffect(() => {
    soundBlockedRef.current = onSoundBlocked;
  });
  const [choice, setChoice] = useState<"auto" | "play" | "pause">("auto");

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const nearIO = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) setNear(true);
      },
      { rootMargin: NEAR_MARGIN },
    );
    const farIO = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) setNear(false);
      },
      { rootMargin: RELEASE_MARGIN },
    );
    const visibleIO = new IntersectionObserver(
      ([entry]) => {
        metricsRef.current.ratio = entry.intersectionRatio;
        const root = entry.rootBounds;
        const rect = entry.boundingClientRect;
        if (root) {
          const dx = (rect.left + rect.right) / 2 - (root.left + root.right) / 2;
          const dy = (rect.top + rect.bottom) / 2 - (root.top + root.bottom) / 2;
          metricsRef.current.distance = Math.hypot(dx, dy) / Math.max(1, Math.hypot(root.width, root.height));
        } else {
          metricsRef.current.distance = 0;
        }
        setVisible(entry.intersectionRatio >= 0.25);
        playbackRef.current?.update();
      },
      { threshold: [0, 0.25, 0.5, 0.75, 1] },
    );
    nearIO.observe(el);
    farIO.observe(el);
    visibleIO.observe(el);
    return () => {
      nearIO.disconnect();
      farIO.disconnect();
      visibleIO.disconnect();
    };
  }, []);

  // Fora da tela (além da margem de liberação), solta o recurso do <video> para não acumular
  // decodificadores/requisições em grades e prateleiras longas; a capa continua no lugar.
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (canLoad) {
      wasLoadedRef.current = true;
      return;
    }
    if (!wasLoadedRef.current) return;
    wasLoadedRef.current = false;
    el.pause();
    setPlaying(false);
    el.load();
  }, [canLoad]);

  useEffect(() => {
    if (ref.current) ref.current.muted = muted;
  }, [muted]);

  // Decisão da loja: o vídeo é o produto, então toca sozinho mesmo com movimento reduzido no aparelho.
  const autoplay = choice === "auto" && !blocked;
  const wantsAmbient = canLoad && visible && gate && autoplay;

  useEffect(() => {
    if (!wantsAmbient) {
      setSlot(false);
      return;
    }
    const registration = registerPlayback({
      score: () => metricsRef.current,
      allow: (value) => setSlot(value),
    });
    playbackRef.current = registration;
    return () => {
      if (playbackRef.current === registration) playbackRef.current = null;
      registration.dispose();
    };
  }, [wantsAmbient]);

  const shouldPlay = canLoad && visible && gate && (choice === "play" || (autoplay && slot));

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
        src={canLoad ? withBasePath(video.src) : undefined}
        muted
        loop
        playsInline
        width={720}
        height={1280}
        preload={canLoad ? "metadata" : "none"}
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
