"use client";

import { useActionState, useEffect, useRef, useState, type DragEvent } from "react";
import { useFormStatus } from "react-dom";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Clapperboard,
  Film,
  ImagePlus,
  RotateCcw,
  Search,
  Upload,
  Video,
  X,
} from "lucide-react";
import { reelAction, type ActionState } from "@/app/admin/actions";
import { FormMessage, hintClass } from "@/components/admin/FormParts";
import type { Product } from "@/lib/catalog-types";
import type { Reel } from "@/lib/db";
import { formatBRL } from "@/lib/catalog";
import { MAX_IMAGE_BYTES, resolveVideoFormat, validateVideoInput, type VideoFormat } from "@/lib/video-files";
import { formatDuration } from "@/lib/videos";

const IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/avif"]);

const STEPS = [
  { n: 1, title: "Produto", detail: "Escolha o produto do vídeo" },
  { n: 2, title: "Vídeo", detail: "Envie o arquivo" },
  { n: 3, title: "Capa e publicação", detail: "Revise e publique" },
] as const;
type Step = 1 | 2 | 3;

type UploadState =
  | { status: "idle" }
  | { status: "uploading"; progress: number }
  | { status: "done"; src: string; warning?: string }
  | { status: "error"; message: string };

interface UploadResponse {
  src?: unknown;
  warning?: unknown;
  error?: unknown;
}

function validateVideo(file: File): string | null {
  return validateVideoInput(file.size, file.name, file.type);
}

function discardTempUpload(src: string) {
  void fetch(`/api/admin/videos?src=${encodeURIComponent(src)}`, { method: "DELETE", keepalive: true }).catch(() => {});
}

function validateImage(file: File): string | null {
  if (!IMAGE_TYPES.has(file.type)) return "Use uma imagem JPG, PNG, WebP ou AVIF.";
  if (file.size > MAX_IMAGE_BYTES) return "A imagem passa de 15 MB. Reduza antes de enviar.";
  return null;
}

function humanSize(bytes: number): string {
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(bytes >= 10 * 1024 * 1024 ? 0 : 1).replace(".", ",")} MB`;
  }
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

function assignFile(input: HTMLInputElement | null, file: File) {
  if (!input) return;
  try {
    const transfer = new DataTransfer();
    transfer.items.add(file);
    input.files = transfer.files;
  } catch {
    // Navegador sem DataTransfer: o arquivo ainda vai pela ação quando escolhido no próprio input.
  }
}

function WizardSubmit({
  label,
  onInvalid,
  uploading,
}: {
  label: string;
  onInvalid: () => boolean;
  uploading: boolean;
}) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending || uploading}
      onClick={(event) => {
        if (onInvalid()) {
          event.preventDefault();
          return;
        }
      }}
      className="inline-flex min-h-11 items-center justify-center gap-2 rounded-[12px] bg-cobalt-700 px-5 text-[14px] font-semibold text-white transition-colors hover:bg-cobalt-800 disabled:cursor-wait disabled:opacity-60"
    >
      {pending ? "Salvando..." : uploading ? "Enviando vídeo..." : label}
    </button>
  );
}

export function ReelForm({
  reel,
  products,
  withVideo = [],
}: {
  reel?: Reel;
  products: Product[];
  /** Ids de produtos que já têm ao menos um vídeo publicado. */
  withVideo?: string[];
}) {
  const [state, action, saving] = useActionState<ActionState, FormData>(reelAction, null);
  const [step, setStep] = useState<Step>(1);
  const [stepError, setStepError] = useState<string | null>(null);
  const [productId, setProductId] = useState(reel?.productId ?? "");
  const [query, setQuery] = useState("");
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [videoError, setVideoError] = useState<string | null>(null);
  const [videoDrag, setVideoDrag] = useState(false);
  const [upload, setUpload] = useState<UploadState>({ status: "idle" });
  const [durationSec, setDurationSec] = useState(reel?.durationSec ?? 0);
  const [posterFile, setPosterFile] = useState<File | null>(null);
  const [posterPreview, setPosterPreview] = useState<string | null>(reel?.poster ?? null);
  const [posterError, setPosterError] = useState<string | null>(null);
  const [posterAuto, setPosterAuto] = useState(false);
  const [posterBusy, setPosterBusy] = useState(false);
  const [active, setActive] = useState(reel?.active ?? true);

  const posterSubmitRef = useRef<HTMLInputElement>(null);
  const previewRef = useRef<HTMLVideoElement>(null);
  const videoUrlRef = useRef<string | null>(reel?.src ?? null);
  const posterPreviewUrlRef = useRef<string | null>(null);
  const posterUserRef = useRef(Boolean(reel?.poster));
  const autoPosterRef = useRef(false);
  const autoPosterTimer = useRef<number | undefined>(undefined);
  const captureRetries = useRef(0);
  const xhrRef = useRef<XMLHttpRequest | null>(null);
  const uploadedSrcRef = useRef<string | null>(null);

  useEffect(
    () => () => {
      window.clearTimeout(autoPosterTimer.current);
      const xhr = xhrRef.current;
      if (xhr) {
        xhrRef.current = null;
        xhr.abort();
      }
      if (videoUrlRef.current?.startsWith("blob:")) URL.revokeObjectURL(videoUrlRef.current);
      if (posterPreviewUrlRef.current) URL.revokeObjectURL(posterPreviewUrlRef.current);
    },
    [],
  );

  const selectedProduct = products.find((product) => product.id === productId);
  const needle = query.trim().toLowerCase();
  const filteredProducts = products.filter(
    (product) => !needle || product.name.toLowerCase().includes(needle) || product.sku.toLowerCase().includes(needle),
  );
  const durationValue = Math.max(1, Math.round(durationSec || reel?.durationSec || 6));
  const shownDuration = durationSec || (videoFile ? 0 : reel?.durationSec ?? 0);

  function clearStepError() {
    setStepError(null);
  }

  function applyPoster(file: File, auto: boolean) {
    if (posterPreviewUrlRef.current) URL.revokeObjectURL(posterPreviewUrlRef.current);
    const url = URL.createObjectURL(file);
    posterPreviewUrlRef.current = url;
    setPosterFile(file);
    setPosterPreview(url);
    setPosterError(null);
    setPosterAuto(auto);
    assignFile(posterSubmitRef.current, file);
  }

  function applyPosterFile(file: File): boolean {
    const problem = validateImage(file);
    if (problem) {
      setPosterError(problem);
      return false;
    }
    posterUserRef.current = true;
    applyPoster(file, false);
    return true;
  }

  function captureFrame(auto = false) {
    const video = previewRef.current;
    if (!video || video.readyState < 2 || !video.videoWidth || !video.videoHeight) {
      if (auto && captureRetries.current < 6) {
        captureRetries.current += 1;
        window.setTimeout(() => captureFrame(true), 250);
        return;
      }
      if (!auto) setPosterError("O vídeo ainda está carregando. Toque de novo em instantes ou escolha uma imagem.");
      return;
    }
    captureRetries.current = 0;
    const maxWidth = 720;
    const scale = Math.min(1, maxWidth / video.videoWidth);
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(video.videoWidth * scale);
    canvas.height = Math.round(video.videoHeight * scale);
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    setPosterBusy(true);
    canvas.toBlob(
      (blob) => {
        setPosterBusy(false);
        if (!blob) {
          if (!auto) setPosterError("Não foi possível gerar a capa deste vídeo. Envie uma imagem.");
          return;
        }
        const file = new File([blob], "capa-do-video.jpg", { type: "image/jpeg" });
        applyPoster(file, auto);
      },
      "image/jpeg",
      0.9,
    );
  }

  function startUpload(file: File, format: VideoFormat) {
    xhrRef.current?.abort();
    const xhr = new XMLHttpRequest();
    xhrRef.current = xhr;
    uploadedSrcRef.current = null;
    setUpload({ status: "uploading", progress: 0 });
    xhr.open("POST", `/api/admin/videos?ext=${encodeURIComponent(format.ext)}`);
    xhr.setRequestHeader("Content-Type", format.mime);
    xhr.upload.onprogress = (event) => {
      if (xhrRef.current !== xhr || !event.lengthComputable) return;
      setUpload({ status: "uploading", progress: Math.min(100, Math.round((event.loaded / event.total) * 100)) });
    };
    xhr.onload = () => {
      if (xhrRef.current !== xhr) return;
      xhrRef.current = null;
      let data: UploadResponse | null = null;
      try {
        data = JSON.parse(xhr.responseText) as UploadResponse;
      } catch {
        data = null;
      }
      if (xhr.status >= 200 && xhr.status < 300 && typeof data?.src === "string") {
        uploadedSrcRef.current = data.src;
        setUpload({ status: "done", src: data.src, warning: typeof data.warning === "string" ? data.warning : undefined });
      } else {
        setUpload({
          status: "error",
          message: typeof data?.error === "string" ? data.error : "Não foi possível enviar o vídeo. Tente novamente.",
        });
      }
    };
    xhr.onerror = () => {
      if (xhrRef.current !== xhr) return;
      xhrRef.current = null;
      setUpload({ status: "error", message: "Falha de conexão ao enviar o vídeo. Verifique a internet e tente novamente." });
    };
    xhr.onabort = () => {
      if (xhrRef.current === xhr) xhrRef.current = null;
    };
    xhr.send(file);
  }

  function discardCurrentUpload() {
    const xhr = xhrRef.current;
    if (xhr) {
      xhrRef.current = null;
      xhr.abort();
    }
    const src = uploadedSrcRef.current;
    uploadedSrcRef.current = null;
    if (src) discardTempUpload(src);
    setUpload({ status: "idle" });
  }

  function retryUpload() {
    if (!videoFile) return;
    const format = resolveVideoFormat(videoFile.name, videoFile.type);
    if (format) startUpload(videoFile, format);
  }

  function applyVideo(file: File): boolean {
    const problem = validateVideo(file);
    if (problem) {
      setVideoError(problem);
      return false;
    }
    const format = resolveVideoFormat(file.name, file.type);
    if (!format) return false;
    discardCurrentUpload();
    if (videoUrlRef.current?.startsWith("blob:")) URL.revokeObjectURL(videoUrlRef.current);
    const url = URL.createObjectURL(file);
    videoUrlRef.current = url;
    setVideoUrl(url);
    setVideoFile(file);
    setVideoError(null);
    clearStepError();
    setDurationSec(0);
    autoPosterRef.current = !posterUserRef.current || posterAuto;
    captureRetries.current = 0;
    startUpload(file, format);
    return true;
  }

  function clearVideo() {
    discardCurrentUpload();
    if (videoUrlRef.current?.startsWith("blob:")) URL.revokeObjectURL(videoUrlRef.current);
    videoUrlRef.current = null;
    setVideoFile(null);
    setVideoUrl(null);
    setVideoError(null);
    setDurationSec(reel?.durationSec ?? 0);
    setPosterBusy(false);
    autoPosterRef.current = false;
    window.clearTimeout(autoPosterTimer.current);
  }

  function handlePreviewMetadata(event: React.SyntheticEvent<HTMLVideoElement>) {
    const video = event.currentTarget;
    const seconds = Number.isFinite(video.duration) && video.duration > 0 ? Math.round(video.duration) : 0;
    if (seconds > 0) setDurationSec(seconds);
    if (!autoPosterRef.current) return;
    window.clearTimeout(autoPosterTimer.current);
    try {
      video.currentTime = Math.min(0.4, Math.max(0.1, (Number.isFinite(video.duration) ? video.duration : 1) / 4));
    } catch {
      // Alguns codecs não aceitam seek: o timer abaixo tenta o quadro atual.
    }
    autoPosterTimer.current = window.setTimeout(() => {
      if (autoPosterRef.current) {
        autoPosterRef.current = false;
        captureFrame(true);
      }
    }, 450);
  }

  function handlePreviewSeeked() {
    if (!autoPosterRef.current) return;
    window.clearTimeout(autoPosterTimer.current);
    autoPosterRef.current = false;
    captureFrame(true);
  }

  function goToStep(target: Step, silent = false) {
    clearStepError();
    if (target === step) return;
    if (target >= 2 && !productId) {
      if (!silent) setStepError("Escolha o produto do vídeo antes de continuar.");
      return;
    }
    if (target >= 3) {
      if (!videoFile && !reel) {
        if (!silent) setStepError("Escolha o arquivo de vídeo antes de continuar.");
        return;
      }
      if (videoFile && upload.status !== "done") {
        if (!silent) {
          setStepError(
            upload.status === "uploading"
              ? "Aguarde o envio do vídeo terminar."
              : upload.status === "error"
                ? "O envio do vídeo falhou. Tente novamente ou remova o arquivo."
                : "Envie o vídeo antes de continuar.",
          );
        }
        return;
      }
      // Um arquivo inválido escolhido depois de um envio já concluído não invalida o vídeo pronto.
      if (videoError) setVideoError(null);
    }
    setStep(target);
  }

  function validatePublish(): boolean {
    if (!productId) {
      setStep(1);
      setStepError("Escolha o produto do vídeo.");
      return true;
    }
    if (!videoFile && !reel) {
      setStep(2);
      setVideoError("Escolha o arquivo de vídeo.");
      return true;
    }
    if (videoFile && upload.status !== "done") {
      setStep(2);
      setStepError(
        upload.status === "uploading"
          ? "Aguarde o envio do vídeo terminar para publicar."
          : upload.status === "error"
            ? "O envio do vídeo falhou. Tente novamente antes de publicar."
            : "Envie o vídeo novamente antes de publicar.",
      );
      return true;
    }
    if (!posterFile && !reel?.poster) {
      setPosterError("Escolha uma capa ou gere a capa a partir do vídeo.");
      return true;
    }
    return false;
  }

  function onVideoDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setVideoDrag(false);
    const file = event.dataTransfer.files?.[0];
    if (file) applyVideo(file);
  }

  return (
    <form action={action} className="mt-5" noValidate>
      {reel ? <input type="hidden" name="id" value={reel.id} /> : null}
      <input type="hidden" name="uploadedVideo" value={upload.status === "done" ? upload.src : ""} />
      <input type="hidden" name="durationSec" value={durationValue} />

      <ol className="grid grid-cols-3 gap-2 sm:gap-3" aria-label="Etapas do cadastro de vídeo">
        {STEPS.map((item) => {
          const done = step > item.n;
          const current = step === item.n;
          return (
            <li key={item.n}>
              <button
                type="button"
                onClick={() => goToStep(item.n as Step)}
                aria-current={current ? "step" : undefined}
                className={`flex h-full w-full items-center gap-2.5 rounded-[14px] border px-2.5 py-2.5 text-left transition-colors sm:gap-3 sm:px-4 ${
                  current
                    ? "border-cobalt-700 bg-cobalt-50/70"
                    : done
                      ? "border-mk-line bg-white hover:border-cobalt-700/40"
                      : "border-mk-line bg-[#f7f9fe] hover:border-mk-line"
                }`}
              >
                <span
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[13px] font-bold ${
                    current
                      ? "bg-cobalt-700 text-white"
                      : done
                        ? "bg-mk-deal text-white"
                        : "bg-white text-mk-soft ring-1 ring-mk-line"
                  }`}
                >
                  {done ? <Check className="h-4 w-4" aria-hidden="true" /> : item.n}
                </span>
                <span className="min-w-0">
                  <span className={`block truncate text-[12px] font-semibold sm:text-[13px] ${current || done ? "text-mk-ink" : "text-mk-soft"}`}>
                    {item.title}
                  </span>
                  <span className="hidden text-[11px] leading-4 text-mk-soft sm:block">{item.detail}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ol>

      {stepError ? (
        <p role="alert" className="mt-3 rounded-[12px] bg-brick-50 px-3 py-2.5 text-[13px] font-medium text-brick-600">
          {stepError}
        </p>
      ) : null}

      {/* Etapa 1 — Produto */}
      <section className={step === 1 ? "mt-4" : "hidden"} aria-label="Etapa 1: produto">
        <div className="rounded-[18px] border border-mk-line bg-[#f9fbff] p-4 sm:p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h3 className="font-display text-[17px] font-bold text-mk-ink">Qual produto vai aparecer no vídeo?</h3>
              <p className="mt-0.5 text-[13px] leading-5 text-mk-soft">
                O vídeo entra na página do produto, no card e na vitrine em vídeo da home.
              </p>
            </div>
            <label className="relative block sm:w-64">
              <span className="sr-only">Buscar produto</span>
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-mk-soft" aria-hidden="true" />
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") event.preventDefault();
                }}
                placeholder="Buscar por nome ou SKU"
                className="h-11 w-full rounded-[12px] border border-mk-line bg-white pl-9 pr-3 text-[14px] text-mk-ink outline-none transition-colors placeholder:text-mk-soft focus:border-cobalt-700 focus:ring-2 focus:ring-cobalt-700/15"
              />
            </label>
          </div>

          <div className="mt-4 max-h-[340px] overflow-y-auto rounded-[14px] border border-mk-line bg-white p-2">
            {filteredProducts.length > 0 ? (
              <ul className="grid gap-1.5 sm:grid-cols-2">
                {filteredProducts.map((product) => {
                  const checked = productId === product.id;
                  const hasVideo = withVideo.includes(product.id);
                  return (
                    <li key={product.id}>
                      <label
                        className={`flex cursor-pointer items-center gap-3 rounded-[12px] border p-2.5 transition-colors ${
                          checked ? "border-cobalt-700 bg-cobalt-50/70" : "border-transparent hover:border-mk-line hover:bg-[#f7f9fe]"
                        }`}
                      >
                        <input
                          type="radio"
                          name="productId"
                          value={product.id}
                          checked={checked}
                          onChange={() => {
                            setProductId(product.id);
                            clearStepError();
                          }}
                          className="sr-only"
                        />
                        <span className="h-12 w-12 shrink-0 overflow-hidden rounded-[10px] border border-mk-line bg-[#eef3fb]">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={product.image} alt="" className="h-full w-full object-cover" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="line-clamp-2 text-[13px] font-semibold leading-4 text-mk-ink">{product.name}</span>
                          <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12px] text-mk-soft">
                            <span className="tabular-nums font-semibold text-mk-ink">{formatBRL(product.price)}</span>
                            <span>{product.sku}</span>
                            {hasVideo ? (
                              <span className="rounded-full bg-mk-deal/[0.1] px-1.5 py-0.5 text-[10px] font-semibold leading-3 text-mk-deal">
                                Já tem vídeo
                              </span>
                            ) : null}
                          </span>
                        </span>
                        <span
                          className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                            checked ? "border-cobalt-700 bg-cobalt-700 text-white" : "border-mk-line bg-white"
                          }`}
                        >
                          {checked ? <Check className="h-3 w-3" aria-hidden="true" /> : null}
                        </span>
                      </label>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="px-3 py-8 text-center text-[13px] text-mk-soft">Nenhum produto encontrado para “{query}”.</p>
            )}
          </div>

          <p className="mt-3 text-[13px] text-mk-soft">
            {selectedProduct ? (
              <>
                Selecionado: <strong className="font-semibold text-mk-ink">{selectedProduct.name}</strong>
              </>
            ) : (
              "Escolha um produto na lista para continuar."
            )}
          </p>
        </div>
      </section>

      {/* Etapa 2 — Vídeo */}
      <section className={step === 2 ? "mt-4" : "hidden"} aria-label="Etapa 2: vídeo">
        <div className="grid gap-4 lg:grid-cols-[minmax(0,240px)_minmax(0,1fr)]">
          <div className="rounded-[18px] border border-mk-line bg-[#08162d] p-3">
            <div className="relative mx-auto aspect-[9/16] w-full max-w-[214px] overflow-hidden rounded-[16px] bg-black">
              {videoUrl ? (
                <video
                  ref={previewRef}
                  src={videoUrl}
                  controls
                  muted
                  playsInline
                  preload="auto"
                  onLoadedMetadata={handlePreviewMetadata}
                  onSeeked={handlePreviewSeeked}
                  className="h-full w-full object-contain"
                />
              ) : reel?.src ? (
                <video
                  src={reel.src}
                  poster={reel.poster}
                  controls
                  muted
                  playsInline
                  preload="metadata"
                  className="h-full w-full object-contain"
                />
              ) : (
                <div className="flex h-full flex-col items-center justify-center gap-2 px-4 text-center text-white/70">
                  <Video className="h-8 w-8" aria-hidden="true" />
                  <span className="text-[12px]">A prévia do vídeo aparece aqui</span>
                </div>
              )}
            </div>
            <p className="mt-2 text-center text-[11px] text-white/60" aria-live="polite">
              {videoFile
                ? upload.status === "uploading"
                  ? upload.progress >= 100
                    ? "Validando vídeo…"
                    : `Enviando vídeo… ${upload.progress}%`
                  : upload.status === "done"
                    ? "Vídeo enviado · pronto para publicar"
                    : upload.status === "error"
                      ? "Envio do vídeo falhou"
                      : "Prévia local"
                : "Vídeo vertical em 9:16 fica melhor no feed"}
            </p>
          </div>

          <div className="flex flex-col gap-3">
            {reel?.src && !videoUrl ? (
              <div className="flex items-center gap-3 rounded-[14px] border border-mk-line bg-white p-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] bg-mk-action-tint text-cobalt-700">
                  <Film className="h-5 w-5" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[13px] font-semibold text-mk-ink">Vídeo atual publicado</p>
                  <p className="truncate text-[12px] text-mk-soft">
                    {reel.src} · {formatDuration(reel.durationSec)}
                  </p>
                </div>
                <a href={reel.src} target="_blank" rel="noreferrer" className="shrink-0 text-[12px] font-semibold text-cobalt-700 hover:underline">
                  Abrir
                </a>
              </div>
            ) : null}

            <div
              onDragOver={(event) => {
                event.preventDefault();
                setVideoDrag(true);
              }}
              onDragLeave={() => setVideoDrag(false)}
              onDrop={onVideoDrop}
              className={`rounded-[18px] border-2 border-dashed p-5 text-center transition-colors ${
                videoDrag
                  ? "border-cobalt-700 bg-cobalt-50/70"
                  : videoError
                    ? "border-brick-600/50 bg-brick-50/40"
                    : videoFile
                      ? "border-mk-deal/50 bg-mk-deal/[0.04]"
                      : "border-mk-line bg-[#f9fbff]"
              }`}
            >
              <input
                id="videoPicker"
                type="file"
                accept="video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov"
                className="sr-only"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  event.target.value = "";
                  if (file) applyVideo(file);
                }}
              />
              <label htmlFor="videoPicker" className="block cursor-pointer">
                <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-white text-cobalt-700 shadow-[0_1px_3px_rgb(16_38_82/0.12)]">
                  <Upload className="h-5 w-5" aria-hidden="true" />
                </span>
                <span className="mt-3 block text-[15px] font-semibold text-mk-ink">
                  {videoFile ? "Trocar arquivo de vídeo" : reel?.src ? "Escolher novo vídeo" : "Arraste o vídeo aqui ou clique para escolher"}
                </span>
                <span className="mt-1 block text-[13px] leading-5 text-mk-soft">
                  MP4 (H.264), WebM ou MOV · até 64 MB
                  {reel?.src ? " · o vídeo atual só é substituído ao salvar" : ""}
                </span>
              </label>

              {videoError ? (
                <p role="alert" className="mx-auto mt-3 max-w-sm rounded-[10px] bg-brick-50 px-3 py-2 text-[12px] font-medium text-brick-600">
                  {videoError}
                </p>
              ) : null}

              {videoFile ? (
                <div className="mx-auto mt-4 max-w-md rounded-[12px] border border-mk-line bg-white px-3 py-2.5 text-left">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-semibold text-mk-ink">{videoFile.name}</p>
                      <p className="text-[12px] text-mk-soft">
                        {humanSize(videoFile.size)}
                        {shownDuration ? ` · ${formatDuration(shownDuration)}` : " · lendo duração…"}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={clearVideo}
                      className="inline-flex min-h-9 items-center gap-1 rounded-[8px] px-2 text-[12px] font-semibold text-mk-soft transition-colors hover:bg-mk-ground hover:text-mk-ink"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                      Remover
                    </button>
                  </div>
                  {upload.status === "uploading" ? (
                    <div
                      role="progressbar"
                      aria-label="Envio do vídeo"
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={upload.progress}
                      className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-mk-line"
                    >
                      <div
                        className="h-full rounded-full bg-cobalt-700 transition-[width] duration-200"
                        style={{ width: `${Math.max(4, upload.progress)}%` }}
                      />
                    </div>
                  ) : null}
                  {upload.status === "done" ? (
                    <p className="mt-2 flex items-center gap-1.5 text-[12px] font-semibold text-mk-deal">
                      <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      Vídeo enviado. Você já pode continuar.
                    </p>
                  ) : null}
                  {upload.status === "error" ? (
                    <div role="alert" className="mt-2 rounded-[10px] bg-brick-50 px-3 py-2 text-[12px] font-medium text-brick-600">
                      <p>{upload.message}</p>
                      <button
                        type="button"
                        onClick={retryUpload}
                        className="mt-1.5 inline-flex min-h-7 items-center gap-1 text-[12px] font-semibold text-cobalt-700 hover:underline"
                      >
                        <RotateCcw className="h-3 w-3" aria-hidden="true" />
                        Tentar novamente
                      </button>
                    </div>
                  ) : null}
                  {upload.status === "done" && upload.warning ? (
                    <p role="status" className="mt-2 rounded-[10px] bg-[#fff8e6] px-3 py-2 text-[12px] leading-4 text-[#7a5200]">
                      {upload.warning}
                    </p>
                  ) : null}
                </div>
              ) : null}
            </div>

            {reel?.src && !videoUrl ? (
              <p className={hintClass}>Quer manter o vídeo atual? Basta avançar para a capa e publicação.</p>
            ) : null}
          </div>
        </div>
      </section>

      {/* Etapa 3 — Capa e publicação */}
      <section className={step === 3 ? "mt-4" : "hidden"} aria-label="Etapa 3: capa e publicação">
        <div className="grid gap-4 lg:grid-cols-[minmax(0,240px)_minmax(0,1fr)]">
          <div className="rounded-[18px] border border-mk-line bg-[#f9fbff] p-4">
            <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-mk-soft">Prévia no card da loja</p>
            <div className="relative mx-auto mt-3 aspect-[3/4] w-full max-w-[200px] overflow-hidden rounded-[22px] bg-cobalt-950 text-white shadow-[0_10px_28px_rgb(6_21_51/0.25)]">
              {posterPreview ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img src={posterPreview} alt="" className="absolute inset-0 h-full w-full object-cover" />
              ) : (
                <div className="flex h-full items-center justify-center text-white/50">
                  <ImagePlus className="h-8 w-8" aria-hidden="true" />
                </div>
              )}
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#061533eb] via-[#061533cc] to-transparent px-3.5 pb-3.5 pt-12">
                <p className="line-clamp-2 text-[14px] font-semibold leading-[1.2]">
                  {selectedProduct?.name ?? "Escolha o produto"}
                </p>
                <p className="tabular-nums mt-1.5 text-[16px] font-bold">
                  {selectedProduct ? formatBRL(selectedProduct.price) : "R$ —"}
                </p>
              </div>
            </div>
            <p className="mt-3 text-center text-[12px] text-mk-soft">
              {shownDuration ? `Vídeo de ${formatDuration(shownDuration)}` : "Duração detectada ao enviar"}
            </p>
          </div>

          <div className="flex flex-col gap-4">
            <div className="rounded-[18px] border border-mk-line bg-white p-4 sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 className="text-[15px] font-semibold text-mk-ink">Capa do vídeo</h3>
                  <p className="mt-0.5 text-[12px] leading-4 text-mk-soft">
                    É a imagem que aparece antes do vídeo tocar. JPG, PNG, WebP ou AVIF até 15 MB.
                  </p>
                </div>
                {videoUrl ? (
                  <button
                    type="button"
                    onClick={() => captureFrame(false)}
                    disabled={posterBusy}
                    className="inline-flex min-h-10 items-center gap-2 rounded-[10px] border border-mk-line bg-white px-3 text-[12px] font-semibold text-cobalt-700 transition-colors hover:bg-mk-action-tint disabled:opacity-60"
                  >
                    <Clapperboard className="h-4 w-4" aria-hidden="true" />
                    {posterBusy ? "Gerando..." : posterAuto ? "Gerar outra capa do vídeo" : "Usar um quadro do vídeo"}
                  </button>
                ) : null}
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-3">
                <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-[12px] border border-mk-line bg-[#eef3fb]">
                  {posterPreview ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img src={posterPreview} alt="Prévia da capa" className="h-full w-full object-cover" />
                  ) : (
                    <ImagePlus className="h-5 w-5 text-mk-soft" aria-hidden="true" />
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    id="posterPicker"
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/avif"
                    className="sr-only"
                    onChange={(event) => {
                      const file = event.target.files?.[0];
                      event.target.value = "";
                      if (file) applyPosterFile(file);
                    }}
                  />
                  {/* Input que vai no FormData; recebe o arquivo do quadro do vídeo ou da imagem escolhida. */}
                  <input ref={posterSubmitRef} type="file" name="posterFile" className="hidden" tabIndex={-1} aria-hidden="true" />
                  <label
                    htmlFor="posterPicker"
                    className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-[12px] border border-mk-line bg-white px-4 text-[13px] font-semibold text-mk-ink transition-colors hover:bg-mk-action-tint"
                  >
                    <ImagePlus className="h-4 w-4 text-cobalt-700" aria-hidden="true" />
                    {posterPreview ? "Trocar imagem" : "Escolher imagem"}
                  </label>
                  {posterAuto ? (
                    <span className="rounded-full bg-mk-action-tint px-2.5 py-1 text-[11px] font-semibold text-cobalt-700">
                      Capa gerada do vídeo
                    </span>
                  ) : null}
                </div>
              </div>

              {posterError ? (
                <p role="alert" className="mt-3 rounded-[10px] bg-brick-50 px-3 py-2 text-[12px] font-medium text-brick-600">
                  {posterError}
                </p>
              ) : null}
              {!videoUrl && !posterPreview ? (
                <p className={hintClass}>Envie uma imagem de capa para o vídeo aparecer na loja.</p>
              ) : null}
            </div>

            <label className="flex cursor-pointer items-start gap-3 rounded-[16px] border border-mk-line bg-[#f9fbff] p-4">
              <input
                type="checkbox"
                name="active"
                checked={active}
                onChange={(event) => setActive(event.target.checked)}
                className="mt-0.5 h-5 w-5 accent-cobalt-700"
              />
              <span>
                <span className="block text-[14px] font-semibold text-mk-ink">Publicar na loja agora</span>
                <span className="mt-0.5 block text-[12px] leading-4 text-mk-soft">
                  Desmarque para salvar como pausado e publicar depois.
                </span>
              </span>
            </label>

            <FormMessage state={state} />
          </div>
        </div>
      </section>

      <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-mk-line pt-4">
        {step > 1 ? (
          <button
            type="button"
            onClick={() => goToStep((step - 1) as Step)}
            className="inline-flex min-h-11 items-center gap-2 rounded-[12px] border border-mk-line bg-white px-4 text-[14px] font-semibold text-mk-ink transition-colors hover:bg-mk-action-tint"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Voltar
          </button>
        ) : null}
        {step < 3 ? (
          <button
            type="button"
            onClick={() => goToStep((step + 1) as Step)}
            className="inline-flex min-h-11 items-center gap-2 rounded-[12px] bg-cobalt-700 px-5 text-[14px] font-semibold text-white transition-colors hover:bg-cobalt-800"
          >
            Continuar
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        ) : (
          <WizardSubmit
            label={reel ? "Salvar alterações" : "Publicar vídeo"}
            onInvalid={validatePublish}
            uploading={upload.status === "uploading"}
          />
        )}
        <Link
          href="/admin/videos"
          onClick={() => {
            if (!saving) discardCurrentUpload();
          }}
          className="ml-auto text-[13px] font-semibold text-mk-soft hover:text-mk-ink"
        >
          Cancelar
        </Link>
      </div>
    </form>
  );
}
