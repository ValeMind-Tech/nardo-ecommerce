import type { Metadata } from "next";
import { CatalogExplorer } from "@/components/catalog/CatalogExplorer";
import { STORE } from "@/data/store";
import type { SortOption } from "@/lib/catalog";

export const metadata: Metadata = {
  title: `Catálogo | ${STORE.name}`,
  description:
    "Explore todas as categorias do Atacado Nardo e Vera: capas, personalizadas, eletrônicos, perfumes árabes, brinquedos, make, ferramentas e utilidades.",
};

const VALID_SORTS: SortOption[] = ["relevancia", "menor-preco", "maior-preco", "ofertas"];

export default async function CatalogoPage({
  searchParams,
}: {
  searchParams: Promise<{ categoria?: string; q?: string; ordenar?: string }>;
}) {
  const params = await searchParams;
  const initialSort = VALID_SORTS.includes(params.ordenar as SortOption)
    ? (params.ordenar as SortOption)
    : "relevancia";

  return (
    <CatalogExplorer
      initialCategory={params.categoria ?? ""}
      initialQuery={params.q ?? ""}
      initialSort={initialSort}
    />
  );
}
