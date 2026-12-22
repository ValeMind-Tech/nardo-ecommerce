import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import path from "node:path";
import { planMediaResponse } from "@/lib/media";
import { uploadDir } from "@/lib/uploads";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const TYPES: Record<string, string> = {
  webp: "image/webp",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  avif: "image/avif",
  mp4: "video/mp4",
  webm: "video/webm",
  mov: "video/quicktime",
};

interface UploadFile {
  file: string;
  type: string;
  size: number;
}

async function resolveUpload(segments: string[]): Promise<UploadFile | null> {
  if (segments.length === 0) return null;
  if (segments.some((segment) => !segment || segment === "." || segment === ".." || segment.includes("\\") || segment.includes("/") || segment.includes("\0"))) {
    return null;
  }
  const root = path.resolve(uploadDir());
  const file = path.resolve(root, ...segments);
  if (!file.startsWith(`${root}${path.sep}`)) return null;
  const type = TYPES[path.extname(file).slice(1).toLowerCase()];
  if (!type) return null;
  try {
    const info = await stat(file);
    if (!info.isFile()) return null;
    return { file, type, size: info.size };
  } catch {
    return null;
  }
}

/**
 * Converte o arquivo em ReadableStream com backpressure e cancelamento seguro: quando o navegador
 * cancela um Range no meio (troca de faixa, seek, sair da página), o arquivo é fechado sem erros.
 */
function fileStream(file: string, range: { start: number; end: number } | null): ReadableStream<Uint8Array> {
  const nodeStream = range ? createReadStream(file, { start: range.start, end: range.end }) : createReadStream(file);
  const iterator = nodeStream[Symbol.asyncIterator]();
  let cancelled = false;
  return new ReadableStream<Uint8Array>(
    {
      async pull(controller) {
        try {
          const { value, done } = await iterator.next();
          if (cancelled) return;
          if (done) {
            controller.close();
            return;
          }
          controller.enqueue(value as Uint8Array);
        } catch (error) {
          if (!cancelled) controller.error(error);
        }
      },
      async cancel() {
        cancelled = true;
        try {
          await iterator.return?.();
        } catch {
          // Stream já encerrado pelo Node.
        }
        nodeStream.destroy();
      },
    },
    { highWaterMark: 1 },
  );
}

async function serve(request: Request, params: Promise<{ path: string[] }>, headOnly: boolean): Promise<Response> {
  const { path: segments } = await params;
  const found = await resolveUpload(segments);
  if (!found) {
    return new Response(headOnly ? null : "Not found", {
      status: 404,
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  }
  const plan = planMediaResponse(found.size, found.type, request.headers.get("range"));
  if (plan.status === 416 || headOnly) {
    return new Response(null, { status: plan.status, headers: plan.headers });
  }
  return new Response(fileStream(found.file, plan.range), {
    status: plan.status,
    headers: plan.headers,
  });
}

export function GET(request: Request, { params }: { params: Promise<{ path: string[] }> }) {
  return serve(request, params, false);
}

export function HEAD(request: Request, { params }: { params: Promise<{ path: string[] }> }) {
  return serve(request, params, true);
}
