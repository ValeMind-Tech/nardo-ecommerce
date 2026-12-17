import "server-only";

import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import sharp from "sharp";

const MAX_IMAGE_BYTES = 15 * 1024 * 1024;
const MAX_VIDEO_BYTES = 64 * 1024 * 1024;
const IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/avif"]);
const VIDEO_TYPES = new Set(["video/mp4", "video/webm", "video/quicktime"]);
const VIDEO_EXT: Record<string, string> = { mp4: "video/mp4", webm: "video/webm", mov: "video/quicktime" };

/** Alguns navegadores não preenchem o tipo MIME de .mov/.mp4; nesse caso vale a extensão. */
function videoMime(file: File): string | null {
  if (VIDEO_TYPES.has(file.type)) return file.type;
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  return VIDEO_EXT[ext] ?? null;
}

export function uploadDir(): string {
  return path.join(process.env.DATA_DIR ?? path.join(process.cwd(), "data"), "uploads");
}

async function ensureDir(folder: string): Promise<string> {
  const dir = path.join(uploadDir(), folder);
  await mkdir(dir, { recursive: true });
  return dir;
}

export function mediaPath(folder: string, file: string): string {
  return `/media/${folder}/${file}`;
}

export async function saveImage(file: File, folder: string, maxWidth = 1600): Promise<string> {
  if (!file || !(file instanceof File) || file.size === 0) throw new Error("Escolha uma imagem.");
  if (file.size > MAX_IMAGE_BYTES) throw new Error("A imagem passa de 15 MB. Reduza antes de enviar.");
  if (!IMAGE_TYPES.has(file.type)) throw new Error("Use uma imagem JPG, PNG, WebP ou AVIF.");

  const dir = await ensureDir(folder);
  const base = randomUUID();
  const buffer = Buffer.from(await file.arrayBuffer());
  const pipeline = sharp(buffer).rotate().resize({ width: maxWidth, withoutEnlargement: true });

  await pipeline.clone().webp({ quality: 84 }).toFile(path.join(dir, `${base}.webp`));
  await pipeline.clone().resize({ width: 480, withoutEnlargement: true }).webp({ quality: 78 }).toFile(path.join(dir, `${base}-480w.webp`));
  return mediaPath(folder, `${base}.webp`);
}

export async function saveVideo(file: File, folder: string): Promise<string> {
  if (!file || !(file instanceof File) || file.size === 0) throw new Error("Escolha um vídeo.");
  if (file.size > MAX_VIDEO_BYTES) throw new Error("O vídeo passa de 64 MB. Comprima antes de enviar.");
  const mime = videoMime(file);
  if (!mime) throw new Error("Use um vídeo MP4, WebM ou MOV.");

  const dir = await ensureDir(folder);
  const extension = mime === "video/webm" ? "webm" : mime === "video/quicktime" ? "mov" : "mp4";
  const name = `${randomUUID()}.${extension}`;
  await writeFile(path.join(dir, name), Buffer.from(await file.arrayBuffer()));
  return mediaPath(folder, name);
}

/** Imagem opcional: mantém a atual quando o formulário não traz arquivo novo. */
export async function replaceImage(file: File, current: string, folder: string, maxWidth = 1600): Promise<string> {
  if (!file || !(file instanceof File) || file.size === 0) return current;
  return saveImage(file, folder, maxWidth);
}
