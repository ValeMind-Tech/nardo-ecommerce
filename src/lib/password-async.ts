import { randomBytes, scrypt, timingSafeEqual, type ScryptOptions } from "node:crypto";

/**
 * Hash de senha dos clientes: scrypt do Node (sem criptografia própria), assíncrono para não
 * travar o servidor e com custo maior que o do painel. Os parâmetros ficam gravados no hash,
 * então dá para aumentar o custo no futuro e regravar o hash no próximo login (needsRehash).
 */
export const SCRYPT_PARAMS = { N: 16384, r: 16, p: 1 } as const;
const KEY_LENGTH = 64;
const SCHEME = "scrypt-v2";
const MAX_MEMORY = 128 * 1024 * 1024;

function derive(password: string, salt: Buffer, length: number, params: { N: number; r: number; p: number }): Promise<Buffer> {
  const options: ScryptOptions = { ...params, maxmem: MAX_MEMORY };
  return new Promise((resolve, reject) => {
    scrypt(password.normalize("NFKC"), salt, length, options, (error, key) => (error ? reject(error) : resolve(key)));
  });
}

export async function hashPasswordAsync(password: string): Promise<string> {
  const salt = randomBytes(16);
  const { N, r, p } = SCRYPT_PARAMS;
  const key = await derive(password, salt, KEY_LENGTH, SCRYPT_PARAMS);
  return [SCHEME, N, r, p, salt.toString("hex"), key.toString("hex")].join("$");
}

function parse(stored: string) {
  const [scheme, n, r, p, salt, hash] = stored.split("$");
  if (scheme !== SCHEME || !salt || !hash) return null;
  const params = { N: Number(n), r: Number(r), p: Number(p) };
  // Limites de sanidade: um hash adulterado não pode pedir memória sem fim.
  if (![params.N, params.r, params.p].every(Number.isInteger) || params.N < 2 ** 12 || params.N > 2 ** 18 || params.r < 1 || params.r > 32 || params.p < 1 || params.p > 4) {
    return null;
  }
  const expected = Buffer.from(hash, "hex");
  if (expected.length !== KEY_LENGTH) return null;
  return { params, salt: Buffer.from(salt, "hex"), expected };
}

export async function verifyPasswordAsync(password: string, stored: string): Promise<boolean> {
  const parsed = parse(stored);
  if (!parsed) return false;
  const actual = await derive(password, parsed.salt, parsed.expected.length, parsed.params);
  return timingSafeEqual(actual, parsed.expected);
}

/** True quando o hash usa parâmetros mais fracos que os atuais. */
export function needsRehash(stored: string): boolean {
  const parsed = parse(stored);
  if (!parsed) return true;
  return parsed.params.N < SCRYPT_PARAMS.N || parsed.params.r < SCRYPT_PARAMS.r || parsed.params.p < SCRYPT_PARAMS.p;
}
