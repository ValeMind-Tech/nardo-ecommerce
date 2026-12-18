/**
 * Configuração do Mercado Pago lida do ambiente.
 * Sem MERCADOPAGO_ACCESS_TOKEN o checkout continua apenas com o pedido pelo WhatsApp.
 */

export interface MercadoPagoConfig {
  accessToken: string;
  publicKey: string;
  webhookSecret: string;
  apiBase: string;
}

const DEFAULT_API_BASE = "https://api.mercadopago.com";

export function getMercadoPagoConfig(): MercadoPagoConfig {
  return {
    accessToken: (process.env.MERCADOPAGO_ACCESS_TOKEN ?? "").trim(),
    publicKey: (process.env.MERCADOPAGO_PUBLIC_KEY ?? "").trim(),
    webhookSecret: (process.env.MERCADOPAGO_WEBHOOK_SECRET ?? "").trim(),
    apiBase: (process.env.MERCADOPAGO_API_BASE ?? DEFAULT_API_BASE).trim().replace(/\/+$/, "") || DEFAULT_API_BASE,
  };
}

export function isMercadoPagoConfigured(config: MercadoPagoConfig = getMercadoPagoConfig()): boolean {
  return config.accessToken.length > 0;
}

/** Cartão transparente (Brick) exige a Public Key além do Access Token. */
export function isMercadoPagoCardConfigured(config: MercadoPagoConfig = getMercadoPagoConfig()): boolean {
  return isMercadoPagoConfigured(config) && config.publicKey.length > 0;
}

/**
 * Token TEST- é sempre credencial de teste. Tokens APP_USR- podem ser da conta de produção ou de uma conta de teste
 * (o painel do Mercado Pago emite os dois formatos), então não dá para afirmar que são de produção só pelo prefixo.
 */
export function mercadoPagoMode(config: MercadoPagoConfig = getMercadoPagoConfig()): "test" | "production" {
  return config.accessToken.startsWith("TEST-") ? "test" : "production";
}

export const SITE_URL_ENV = "SITE_URL";
