"use client";

/**
 * Ponto de encaixe para verificação antirrobô (ex.: Cloudflare Turnstile).
 * Mantido desligado nesta fase: não carrega nenhum script externo nem bloqueia formulários.
 * Quando for ativado no futuro, ler a chave pública de configuração e chamar onToken com o token obtido.
 */
export const ANTIBOT_ENABLED = false;

export function TurnstileSlot({
  action,
  onToken,
}: {
  action: "signup" | "login" | "forgot-password" | "resend";
  onToken?: (token: string | null) => void;
}) {
  void action;
  void onToken;
  if (!ANTIBOT_ENABLED) return null;
  return null;
}
