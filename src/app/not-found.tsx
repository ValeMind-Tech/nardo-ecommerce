import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export default function NotFound() {
  return (
    <div className="nv-container py-20 text-center">
      <h1 className="font-display text-5xl font-extrabold uppercase text-[#0b1f4b]">
        Página não encontrada
      </h1>
      <p className="mx-auto mt-3 max-w-md text-base text-[#475569]">
        O item ou endereço que você tentou acessar não está disponível. Volte ao catálogo para ver
        as mercadorias disponíveis no atacado.
      </p>
      <div className="mt-7 flex justify-center gap-3">
        <Link
          href="/"
          className="inline-flex h-11 items-center gap-2 rounded-lg border border-[#c2d0e6] bg-white px-5 text-sm font-semibold text-[#0b1f4b] transition hover:bg-[#eef2f8]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Voltar ao início
        </Link>
        <Link
          href="/catalogo"
          className="inline-flex h-11 items-center rounded-lg bg-[#164bb8] px-5 text-sm font-bold text-white transition hover:bg-[#103a94]"
        >
          Explorar catálogo
        </Link>
      </div>
    </div>
  );
}
