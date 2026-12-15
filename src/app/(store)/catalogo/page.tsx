import { Suspense } from "react";
import type { Metadata } from "next";
import { CatalogExplorer } from "@/components/catalog/CatalogExplorer";
import { getCatalog } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const { store } = getCatalog();
  return {
    title: `Catálogo | ${store.name}`,
    description: "Explore todas as categorias do Atacado Nardo e Vera: capas, personalizadas, eletrônicos, perfumes árabes, brinquedos, make, ferramentas e utilidades.",
  };
}

export default function CatalogoPage() {
  return (
    <Suspense
      fallback={
        <div className="nv-container pb-12 pt-3 lg:pt-6">
          <div className="lg:grid lg:grid-cols-[240px_minmax(0,1fr)] lg:gap-x-6">
            <div className="hidden h-96 lg:block" />
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3 lg:mt-11 lg:gap-4 xl:grid-cols-4">
              {Array.from({ length: 8 }, (_, i) => (
                <div key={i} className="mk-panel aspect-[3/5] animate-pulse" />
              ))}
            </div>
          </div>
        </div>
      }
    >
      <CatalogExplorer />
    </Suspense>
  );
}
