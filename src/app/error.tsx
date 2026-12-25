"use client";

import { usePathname } from "next/navigation";

export default function ErrorPage({ reset }: { reset: () => void }) {
  // No painel, o início também leva ao login quando a sessão expirou.
  const home = usePathname().startsWith("/admin") ? "/admin" : "/";
  return (
    <main className="mx-auto max-w-lg px-6 py-20 text-center">
      <h1 className="text-[24px] font-bold text-mk-ink">Algo deu errado nesta página</h1>
      <p className="mt-3 text-[15px] text-mk-soft">Tente de novo. Se continuar, volte para o início e repita o que estava fazendo.</p>
      <div className="mt-6 flex justify-center gap-3">
        <button type="button" onClick={reset} className="h-12 rounded-[4px] bg-cobalt-700 px-6 font-semibold text-white hover:bg-cobalt-800">
          Tentar de novo
        </button>
        <a href={home} className="inline-flex h-12 items-center rounded-[4px] px-4 font-semibold text-cobalt-700 hover:underline">
          Ir para o início
        </a>
      </div>
    </main>
  );
}
