/** Regras de arquivos de vídeo compartilhadas entre o painel (navegador) e o servidor. */

export const MAX_VIDEO_BYTES = 64 * 1024 * 1024;
export const MAX_IMAGE_BYTES = 15 * 1024 * 1024;

export const IMAGE_MIME = new Set(["image/jpeg", "image/png", "image/webp", "image/avif"]);

/** Validação da foto/capa no navegador antes de enviar (tipo e tamanho). */
export function validateImageInput(size: number, mime: string): string | null {
  if (!IMAGE_MIME.has(mime.toLowerCase().split(";")[0].trim())) return "Use uma imagem JPG, PNG, WebP ou AVIF.";
  if (size === 0) return "O arquivo está vazio.";
  if (size > MAX_IMAGE_BYTES) return "A imagem passa de 15 MB. Reduza antes de enviar.";
  return null;
}

export type VideoExtension = "mp4" | "webm" | "mov";

export interface VideoFormat {
  ext: VideoExtension;
  mime: string;
}

export const VIDEO_MIME: Record<VideoExtension, string> = {
  mp4: "video/mp4",
  webm: "video/webm",
  mov: "video/quicktime",
};

const MIME_EXT: Record<string, VideoExtension> = {
  "video/mp4": "mp4",
  "video/webm": "webm",
  "video/quicktime": "mov",
};

/** Extensão válida (primeiro) ou MIME reconhecido (quando o navegador não informa o tipo de .mov/.mp4). */
export function resolveVideoFormat(fileName: string, mime: string): VideoFormat | null {
  const ext = fileName.split(".").pop()?.toLowerCase() ?? "";
  if (ext === "mp4" || ext === "webm" || ext === "mov") return { ext, mime: VIDEO_MIME[ext] };
  const fromMime = MIME_EXT[mime.toLowerCase().split(";")[0].trim()];
  return fromMime ? { ext: fromMime, mime: VIDEO_MIME[fromMime] } : null;
}

export function validateVideoInput(size: number, fileName: string, mime: string): string | null {
  if (!resolveVideoFormat(fileName, mime)) return "Formato não aceito. Envie um vídeo MP4, WebM ou MOV.";
  if (size === 0) return "O arquivo está vazio.";
  if (size > MAX_VIDEO_BYTES) return "O vídeo passa de 64 MB. Comprima antes de enviar.";
  return null;
}

export function isVideoUploadPath(value: string): boolean {
  return /^\/media\/videos\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(mp4|webm|mov)$/.test(value);
}

const ascii = (bytes: Uint8Array, start: number, end: number) => String.fromCharCode(...bytes.slice(start, end));

/** Confere a assinatura do container no início do arquivo (não confia só no nome/MIME). */
export function hasVideoMagic(ext: VideoExtension, header: Uint8Array): boolean {
  if (ext === "webm") {
    return header.length >= 4 && header[0] === 0x1a && header[1] === 0x45 && header[2] === 0xdf && header[3] === 0xa3;
  }
  if (header.length < 12) return false;
  const box = ascii(header, 4, 8);
  if (ext === "mp4") return box === "ftyp";
  // QuickTime .mov pode começar com ftyp ou direto em moov/mdat/wide/free.
  return ["ftyp", "moov", "mdat", "wide", "free", "skip", "pnot"].includes(box);
}

export const FASTSTART_WARNING =
  "Este vídeo está com o índice no final do arquivo (sem faststart). Ele toca normalmente, mas pode demorar mais para começar em conexões lentas. Se puder, exporte com a opção faststart/streaming ativada.";
