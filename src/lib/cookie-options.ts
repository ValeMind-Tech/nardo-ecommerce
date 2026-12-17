export const SESSION_COOKIE = "nv_admin_session";
export const DEVICE_COOKIE = "nv_device";

/** O prefixo __Host- exige Secure, Path=/ e nenhum Domain: só vale com cookie seguro. */
export function cookieName(base: string, secure: boolean): string {
  return secure ? `__Host-${base}` : base;
}

export function cookieOptions(secure: boolean, maxAgeSeconds: number) {
  return { httpOnly: true, sameSite: "lax" as const, secure, path: "/", maxAge: maxAgeSeconds };
}

/**
 * Para apagar um cookie com prefixo __Host- o navegador exige os mesmos atributos
 * (Secure e Path=/). Por isso o logout envia valor vazio e idade 0 com as opções completas.
 */
export function expiredCookieOptions(secure: boolean) {
  return { ...cookieOptions(secure, 0), maxAge: 0, expires: new Date(0) };
}
