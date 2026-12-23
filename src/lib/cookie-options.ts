export const SESSION_COOKIE = "nv_admin_session";
export const DEVICE_COOKIE = "nv_device";
export const CUSTOMER_COOKIE = "nv_customer";
export const CUSTOMER_DEVICE_COOKIE = "nv_cdevice";
export const CUSTOMER_SIGNUP_COOKIE = "nv_csignup";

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

/** Cookie do cliente: sem maxAge = cookie de sessão (some ao fechar o navegador); com maxAge = "manter conectado". */
export function customerCookieOptions(secure: boolean, maxAgeSeconds?: number): ReturnType<typeof cookieOptions> | Omit<ReturnType<typeof cookieOptions>, "maxAge"> {
  const { maxAge: _ignored, ...base } = cookieOptions(secure, 0);
  return maxAgeSeconds ? { ...base, maxAge: maxAgeSeconds } : base;
}
