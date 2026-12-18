/** Plano de resposta HTTP para arquivos de mídia, com suporte a byte ranges (RFC 9110). */

export type RangePlan = { kind: "full" } | { kind: "partial"; start: number; end: number } | { kind: "unsatisfiable" };

export interface MediaResponsePlan {
  status: 200 | 206 | 416;
  headers: Record<string, string>;
  range: { start: number; end: number } | null;
}

const MAX_SAFE_DIGITS = /^\d+$/;

/**
 * Interpreta um único byte range. Range inválido ou múltiplo é ignorado (resposta completa 200),
 * como o RFC permite; range sintaticamente válido fora do arquivo responde 416.
 */
export function parseByteRange(header: string | null, size: number): RangePlan {
  if (!header) return { kind: "full" };
  const value = header.trim();
  if (!/^bytes=/i.test(value)) return { kind: "full" };
  const spec = value.slice("bytes=".length);
  if (!spec || spec.includes(",")) return { kind: "full" };
  const match = /^(\d*)-(\d*)$/.exec(spec);
  if (!match) return { kind: "full" };
  const [, rawStart, rawEnd] = match;
  if (!rawStart && !rawEnd) return { kind: "full" };
  if (size <= 0) return { kind: "unsatisfiable" };

  if (!rawStart) {
    if (!MAX_SAFE_DIGITS.test(rawEnd)) return { kind: "full" };
    const suffix = Number(rawEnd);
    if (suffix === 0) return { kind: "unsatisfiable" };
    // Sufixo maior que o arquivo devolve o arquivo inteiro como 206 (RFC 9110 §14.1.2).
    if (!Number.isSafeInteger(suffix) || suffix >= size) return { kind: "partial", start: 0, end: size - 1 };
    return { kind: "partial", start: size - suffix, end: size - 1 };
  }

  if (!MAX_SAFE_DIGITS.test(rawStart)) return { kind: "full" };
  const start = Number(rawStart);
  if (!Number.isSafeInteger(start) || start >= size) return { kind: "unsatisfiable" };

  if (!rawEnd) return { kind: "partial", start, end: size - 1 };
  if (!MAX_SAFE_DIGITS.test(rawEnd)) return { kind: "full" };
  const end = Number(rawEnd);
  if (Number.isSafeInteger(end) && end < start) return { kind: "full" };
  return { kind: "partial", start, end: Number.isSafeInteger(end) ? Math.min(end, size - 1) : size - 1 };
}

export function planMediaResponse(size: number, contentType: string, rangeHeader: string | null): MediaResponsePlan {
  const headers: Record<string, string> = {
    "Content-Type": contentType,
    "Accept-Ranges": "bytes",
    "Cache-Control": "public, max-age=31536000, immutable",
    "X-Content-Type-Options": "nosniff",
  };
  const plan = parseByteRange(rangeHeader, size);
  if (plan.kind === "unsatisfiable") {
    return {
      status: 416,
      headers: { ...headers, "Content-Range": `bytes */${size}`, "Content-Length": "0" },
      range: null,
    };
  }
  if (plan.kind === "partial") {
    return {
      status: 206,
      headers: {
        ...headers,
        "Content-Range": `bytes ${plan.start}-${plan.end}/${size}`,
        "Content-Length": String(plan.end - plan.start + 1),
      },
      range: { start: plan.start, end: plan.end },
    };
  }
  return {
    status: 200,
    headers: { ...headers, "Content-Length": String(size) },
    range: null,
  };
}
