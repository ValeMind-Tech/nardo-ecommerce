import Link from "next/link";
import { SearchX } from "lucide-react";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-[80rem] py-6 sm:px-8 sm:py-12">
      <div className="mx-auto max-w-xl bg-white px-6 py-10 text-center shadow-[0_1px_2px_rgb(0_0_0/0.12)] sm:rounded-[6px] sm:px-10">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-mk-action-tint text-cobalt-700">
          <SearchX className="h-6 w-6" aria-hidden="true" />
        </div>
        <h1 className="mt-4 text-[22px] font-semibold leading-7 text-mk-ink sm:text-[24px]">Página não encontrada</h1>
        <p className="mx-auto mt-2 max-w-md text-[15px] leading-relaxed text-mk-soft">
          O produto ou endereço que você abriu não está mais disponível. Veja o catálogo para encontrar o que a loja tem hoje.
        </p>
        <div className="mt-6 flex flex-col justify-center gap-2 sm:flex-row">
          <Link
            href="/catalogo"
            className="inline-flex h-12 items-center justify-center rounded-[4px] bg-cobalt-700 px-6 text-[15px] font-semibold text-white transition-colors hover:bg-cobalt-800"
          >
            Ver o catálogo
          </Link>
          <Link
            href="/"
            className="inline-flex h-12 items-center justify-center rounded-[4px] bg-mk-action-tint px-6 text-[15px] font-semibold text-cobalt-700 transition-colors hover:bg-cobalt-100"
          >
            Voltar ao início
          </Link>
        </div>
      </div>
    </div>
  );
}
