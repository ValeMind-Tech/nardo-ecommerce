"use client";

import { loginHref, MESSAGES, parseRetryAfter, tooManyAttempts, type FieldErrors } from "@/lib/customer-ui";

export type ApiFailure = {
  ok: false;
  status: number;
  /** Mensagem pronta para mostrar no topo do formulário. */
  error: string;
  fields: FieldErrors;
  code?: string;
  retryAfter: number | null;
};

export type ApiSuccess<T> = { ok: true; status: number; data: T };

/**
 * Chamada às rotas /api/cliente. Sempre JSON e no mesmo site: o navegador envia o Origin
 * que o servidor exige. Nunca lança erro; devolve uma falha com texto amigável.
 */
export async function callApi<T = Record<string, unknown>>(
  path: string,
  options: { method?: "GET" | "POST" | "PUT" | "DELETE"; body?: unknown; /** Desiste e devolve falha de rede depois desse tempo. */ timeoutMs?: number } = {},
): Promise<ApiSuccess<T> | ApiFailure> {
  const method = options.method ?? "POST";
  // AbortSignal.timeout não existe no iOS 15 nem em navegadores antigos: ali a chamada falharia antes de sair.
  const controller = new AbortController();
  const timer = options.timeoutMs ? setTimeout(() => controller.abort(), options.timeoutMs) : undefined;
  let response: Response;
  try {
    response = await fetch(path, {
      method,
      credentials: "same-origin",
      cache: "no-store",
      signal: controller.signal,
      headers: method === "GET" ? { accept: "application/json" } : { "content-type": "application/json", accept: "application/json" },
      body: method === "GET" ? undefined : JSON.stringify(options.body ?? {}),
    });
  } catch {
    return { ok: false, status: 0, error: MESSAGES.network, fields: {}, retryAfter: null };
  } finally {
    clearTimeout(timer);
  }

  let payload: Record<string, unknown> = {};
  try {
    payload = (await response.json()) as Record<string, unknown>;
  } catch {
    // Corpo vazio ou não JSON: fica o texto genérico abaixo.
  }

  if (response.ok && payload.ok !== false) return { ok: true, status: response.status, data: payload as T };

  const retryAfter = parseRetryAfter(response.headers.get("retry-after"));
  const fields = (payload.fields ?? payload.errors ?? {}) as FieldErrors;
  const serverMessage = typeof payload.error === "string" ? payload.error : "";
  const error =
    response.status === 429
      ? tooManyAttempts(retryAfter)
      : response.status >= 500
        ? MESSAGES.generic
        : serverMessage || (Object.keys(fields).length ? "Confira os campos destacados." : MESSAGES.generic);
  return { ok: false, status: response.status, error, fields, code: typeof payload.code === "string" ? payload.code : undefined, retryAfter };
}

/** Sessão vencida no meio do uso: volta para Entrar e retorna à mesma página depois. */
export function goToLogin(): void {
  window.location.assign(loginHref(`${window.location.pathname}${window.location.search}`, "sessao"));
}
