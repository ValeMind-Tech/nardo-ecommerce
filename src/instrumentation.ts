export function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  if (process.env.NODE_ENV === "production" && process.env.COOKIE_SECURE !== "1") {
    console.warn(
      "[aviso] COOKIE_SECURE não está ligado: o cookie do painel viaja sem a marca Secure. Ligue COOKIE_SECURE=1 assim que houver HTTPS.",
    );
  }
}
