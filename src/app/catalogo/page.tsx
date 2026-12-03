import { Suspense } from "react";
import type { Metadata } from "next";
import { CatalogExplorer } from "@/components/catalog/CatalogExplorer";
import { STORE } from "@/data/store";

export const metadata: Metadata = {
  title: `Catálogo | ${STORE.name}`,
  description:
    "Explore todas as categorias do Atacado Nardo e Vera: capas, personalizadas, eletrônicos, perfumes árabes, brinquedos, make, ferramentas e utilidades.",
};

export default function CatalogoPage() {
  return (
    <Suspense
      fallback={
        <div className="nv-container py-12">
          <div className="h-48 animate-pulse rounded-2xl bg-[#eef2f8]" />
        </div>
      }
    >
      <CatalogExplorer />
    </Suspense>
  );
}
