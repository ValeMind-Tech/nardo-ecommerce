import "server-only";

import { mkdir, stat, unlink } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import sharp from "sharp";
import { IMAGE_MIME, MAX_IMAGE_BYTES } from "@/lib/video-files";

export function uploadDir(): string {
  return path.join(process.env.DATA_DIR ?? path.join(process.cwd(), "data"), "uploads");
}

export async function ensureUploadDir(folder: string): Promise<string> {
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
  if (!IMAGE_MIME.has(file.type.toLowerCase())) throw new Error("Use uma imagem JPG, PNG, WebP ou AVIF.");

  const dir = await ensureUploadDir(folder);
  const base = randomUUID();
  try {
    const buffer = Buffer.from(await file.arrayBuffer());
    const pipeline = sharp(buffer).rotate().resize({ width: maxWidth, withoutEnlargement: true });
    await pipeline.clone().webp({ quality: 84 }).toFile(path.join(dir, `${base}.webp`));
    await pipeline.clone().resize({ width: 480, withoutEnlargement: true }).webp({ quality: 78 }).toFile(path.join(dir, `${base}-480w.webp`));
  } catch {
    // Arquivo corrompido ou que não é imagem de verdade: limpa restos e devolve mensagem clara.
    await removeUpload(mediaPath(folder, `${base}.webp`)).catch(() => {});
    await removeUpload(mediaPath(folder, `${base}-480w.webp`)).catch(() => {});
    throw new Error("Não foi possível ler a imagem. Use um arquivo JPG, PNG, WebP ou AVIF válido.");
  }
  return mediaPath(folder, `${base}.webp`);
}

/** Imagem opcional: mantém a atual quando o formulário não traz arquivo novo. */
export async function replaceImage(file: File, current: string, folder: string, maxWidth = 1600): Promise<string> {
  if (!file || !(file instanceof File) || file.size === 0) return current;
  return saveImage(file, folder, maxWidth);
}

/** Converte um caminho público `/media/...` no arquivo dentro de uploads, recusando travessia de diretório. */
export function uploadFileFor(publicPath: string): string | null {
  if (!publicPath.startsWith("/media/")) return null;
  const segments = publicPath.slice("/media/".length).split("/");
  if (segments.length === 0) return null;
  if (segments.some((segment) => !segment || segment === "." || segment === ".." || segment.includes("\\") || segment.includes("/") || segment.includes("\0"))) {
    return null;
  }
  const root = path.resolve(uploadDir());
  const file = path.resolve(root, ...segments);
  if (!file.startsWith(`${root}${path.sep}`)) return null;
  return file;
}

export async function uploadExists(publicPath: string): Promise<boolean> {
  const file = uploadFileFor(publicPath);
  if (!file) return false;
  try {
    return (await stat(file)).isFile();
  } catch {
    return false;
  }
}

export async function removeUpload(publicPath: string): Promise<void> {
  const file = uploadFileFor(publicPath);
  if (!file) return;
  try {
    await unlink(file);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
  }
}

/** Capas enviadas geram também a miniatura de 480 px; remove as duas variações. */
export async function removeImageUpload(publicPath: string): Promise<void> {
  await removeUpload(publicPath);
  if (publicPath.endsWith(".webp")) {
    await removeUpload(publicPath.replace(/\.webp$/, "-480w.webp"));
  }
}
