import { isIP } from "node:net";

/** Valor usado quando não dá para saber o IP com segurança. Todos esses pedidos dividem o mesmo limite. */
export const UNKNOWN_IP = "unknown";

type HeaderReader = { get(name: string): string | null };

/** Quantos servidores de confiança (proxy) ficam na frente do app. Padrão: 1 (Caddy). */
export function trustedProxyHops(raw = process.env.TRUSTED_PROXY_HOPS): number {
  if (raw === undefined || raw.trim() === "") return 1;
  const value = Number(raw);
  return Number.isInteger(value) && value >= 0 && value <= 5 ? value : 1;
}

function expandIPv6(address: string): number[] | null {
  let text = address;
  const lastColon = text.lastIndexOf(":");
  const tail = text.slice(lastColon + 1);
  if (tail.includes(".")) {
    const octets = tail.split(".").map(Number);
    if (octets.length !== 4 || octets.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return null;
    const high = ((octets[0] << 8) | octets[1]).toString(16);
    const low = ((octets[2] << 8) | octets[3]).toString(16);
    text = `${text.slice(0, lastColon + 1)}${high}:${low}`;
  }
  const halves = text.split("::");
  if (halves.length > 2) return null;
  const head = halves[0] ? halves[0].split(":") : [];
  const rest = halves.length === 2 && halves[1] ? halves[1].split(":") : [];
  const missing = 8 - head.length - rest.length;
  if (halves.length === 1 ? missing !== 0 : missing < 1) return null;
  const groups = [...head, ...Array(halves.length === 2 ? missing : 0).fill("0"), ...rest];
  const numbers = groups.map((group) => parseInt(group || "0", 16));
  return numbers.length === 8 && numbers.every((n) => Number.isInteger(n) && n >= 0 && n <= 0xffff) ? numbers : null;
}

/**
 * Valida o formato e devolve uma forma padronizada.
 * IPv4 mapeado em IPv6 vira IPv4. IPv6 é agrupado pelo prefixo /64, para que
 * trocar os últimos bits do endereço não escape do limite.
 */
export function normalizeIp(value: string): string | null {
  const text = value.trim().replace(/^\[|\]$/g, "");
  const version = isIP(text);
  if (version === 4) return text;
  if (version !== 6) return null;
  const groups = expandIPv6(text.toLowerCase());
  if (!groups) return null;
  const isMappedV4 = groups.slice(0, 5).every((n) => n === 0) && groups[5] === 0xffff;
  if (isMappedV4) return `${groups[6] >> 8}.${groups[6] & 255}.${groups[7] >> 8}.${groups[7] & 255}`;
  return `${groups
    .slice(0, 4)
    .map((n) => n.toString(16))
    .join(":")}::/64`;
}

/**
 * IP do visitante. Só aceita o cabeçalho x-forwarded-for pela contagem de saltos a
 * partir da DIREITA (os servidores de confiança acrescentam o endereço de quem
 * conectou no fim da lista). O que o visitante escreve no começo da lista é ignorado.
 */
export function clientIp(headers: HeaderReader, hops = trustedProxyHops()): string {
  if (hops <= 0) return UNKNOWN_IP;
  const forwarded = headers.get("x-forwarded-for");
  if (!forwarded) return UNKNOWN_IP;
  const parts = forwarded.split(",");
  if (parts.length < hops) return UNKNOWN_IP;
  return normalizeIp(parts[parts.length - hops]) ?? UNKNOWN_IP;
}
