import { randomUUID } from "node:crypto";
import { createWriteStream } from "node:fs";
import { rename, unlink } from "node:fs/promises";
import path from "node:path";
import { currentAdmin } from "@/lib/auth";
import { isReelMediaInUse } from "@/lib/db";
import { pruneOrphanUploads } from "@/lib/upload-cleanup";
import { ensureUploadDir, mediaPath, removeUpload } from "@/lib/uploads";
import {
  FASTSTART_WARNING,
  MAX_VIDEO_BYTES,
  hasVideoMagic,
  isVideoUploadPath,
  type VideoExtension,
} from "@/lib/video-files";
import { inspectMp4File } from "@/lib/video-inspect";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const EXTENSIONS = new Set<VideoExtension>(["mp4", "webm", "mov"]);
let lastPrune = 0;

class UploadError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

function jsonError(message: string, status: number): Response {
  return Response.json({ error: message }, { status });
}

function pruneOccasionally(): void {
  const now = Date.now();
  if (now - lastPrune < 60 * 60 * 1000) return;
  lastPrune = now;
  pruneOrphanUploads(now).catch(() => {});
}

async function discard(file: string): Promise<void> {
  try {
    await unlink(file);
  } catch {
    // Arquivo já removido: nada a fazer.
  }
}

export async function POST(request: Request): Promise<Response> {
  if (!(await currentAdmin())) return jsonError("Sessão expirada. Entre novamente no painel.", 401);

  const requestedExt = (new URL(request.url).searchParams.get("ext") ?? "").toLowerCase() as VideoExtension;
  if (!EXTENSIONS.has(requestedExt)) return jsonError("Formato não aceito. Envie um vídeo MP4, WebM ou MOV.", 400);
  const ext = requestedExt;

  const declared = Number(request.headers.get("content-length") ?? Number.NaN);
  if (Number.isFinite(declared) && declared > MAX_VIDEO_BYTES) {
    return jsonError("O vídeo passa de 64 MB. Comprima antes de enviar.", 413);
  }
  if (Number.isFinite(declared) && declared <= 0) return jsonError("O arquivo está vazio.", 400);
  if (!request.body) return jsonError("Envie o arquivo de vídeo.", 400);

  pruneOccasionally();
  const dir = await ensureUploadDir("videos");
  const id = randomUUID();
  const part = path.join(dir, `${id}.${ext}.part`);
  const final = path.join(dir, `${id}.${ext}`);

  const reader = request.body.getReader();
  const out = createWriteStream(part, { flags: "wx" });
  let outError: Error | null = null;
  out.on("error", (error) => {
    outError = error;
  });
  const closed = new Promise<void>((resolve) => {
    out.once("close", () => resolve());
  });
  const waitDrain = () =>
    new Promise<void>((resolve, reject) => {
      if (outError) {
        reject(outError);
        return;
      }
      const onDrain = () => {
        out.off("error", onError);
        resolve();
      };
      const onError = (error: Error) => {
        out.off("drain", onDrain);
        reject(error);
      };
      out.once("drain", onDrain);
      out.once("error", onError);
    });

  let total = 0;
  let header = Buffer.alloc(0);
  let headerChecked = false;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value || value.length === 0) continue;
      const buffer = Buffer.from(value.buffer, value.byteOffset, value.byteLength);
      if (!headerChecked && header.length < 16) {
        const need = 16 - header.length;
        header = Buffer.concat([header, buffer.subarray(0, Math.min(need, buffer.length))]);
        if (header.length >= 16) {
          headerChecked = true;
          if (!hasVideoMagic(ext, header)) {
            throw new UploadError("O arquivo não parece um vídeo MP4, WebM ou MOV válido.", 415);
          }
        }
      }
      total += buffer.length;
      if (total > MAX_VIDEO_BYTES) {
        throw new UploadError("O vídeo passa de 64 MB. Comprima antes de enviar.", 413);
      }
      if (outError) throw outError;
      if (!out.write(buffer)) await waitDrain();
    }
    if (!headerChecked) {
      if (total === 0) throw new UploadError("O arquivo está vazio.", 400);
      if (total < 64 || !hasVideoMagic(ext, header)) {
        throw new UploadError("O arquivo não parece um vídeo MP4, WebM ou MOV válido.", 415);
      }
    }
    out.end();
    await closed;
    if (outError) throw outError;
  } catch (error) {
    try {
      await reader.cancel();
    } catch {
      // Corpo da requisição já encerrado ou abortado pelo cliente.
    }
    out.destroy();
    await closed;
    await discard(part);
    if (error instanceof UploadError) return jsonError(error.message, error.status);
    if (request.signal.aborted) return new Response(null, { status: 499 });
    return jsonError("Não foi possível receber o vídeo. Verifique a conexão e tente novamente.", 500);
  }

  try {
    let warning: string | undefined;
    if (ext === "mp4" || ext === "mov") {
      const info = await inspectMp4File(part);
      if (!info.ok) {
        await discard(part);
        return jsonError("O arquivo de vídeo parece incompleto ou corrompido. Exporte novamente e tente de novo.", 422);
      }
      if (!info.fastStart) warning = FASTSTART_WARNING;
    }
    await rename(part, final);
    return Response.json(
      { src: mediaPath("videos", `${id}.${ext}`), bytes: total, ...(warning ? { warning } : {}) },
      { status: 201 },
    );
  } catch {
    await discard(part);
    return jsonError("Não foi possível guardar o vídeo. Tente novamente.", 500);
  }
}

export async function DELETE(request: Request): Promise<Response> {
  if (!(await currentAdmin())) return jsonError("Sessão expirada. Entre novamente no painel.", 401);
  const src = new URL(request.url).searchParams.get("src") ?? "";
  if (!isVideoUploadPath(src)) return jsonError("Vídeo inválido.", 400);
  if (isReelMediaInUse(src)) return jsonError("Este vídeo já está publicado e não pode ser apagado por aqui.", 409);
  await removeUpload(src);
  return Response.json({ ok: true });
}
