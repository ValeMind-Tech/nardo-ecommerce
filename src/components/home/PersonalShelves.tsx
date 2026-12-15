"use client";

import { useMemo } from "react";
import { ProductPanel } from "@/components/home/ProductPanel";
import { useCatalog } from "@/components/catalog/CatalogProvider";
import { useShopper } from "@/components/shopper/ShopperProvider";
import { CATEGORY_AFFINITY } from "@/data/affinity";
import { affinityFor, rankProducts } from "@/lib/recommend";
import type { Product } from "@/lib/catalog-types";

/** Prateleiras que só existem para quem já navegou ou comprou. */
export function PersonalShelves() {
  const { viewed, hydrated } = useShopper();
  const { products, productById } = useCatalog();

  const { recent, picked } = useMemo(() => {
    const recent = viewed.map(productById).filter((p): p is Product => Boolean(p));
    if (recent.length === 0) return { recent, picked: [] };
    const affinity = affinityFor(recent.map((p) => p.categorySlug), CATEGORY_AFFINITY);
    const seen = new Set(viewed);
    const picked = rankProducts(
      products.filter((p) => !seen.has(p.id) && affinity.has(p.categorySlug)),
      "relevancia",
      { affinity },
    ).slice(0, 10);
    return { recent, picked };
  }, [viewed, products, productById]);

  if (!hydrated || recent.length === 0) return null;

  return (
    <>
      <ProductPanel title="Continue de onde parou" reason="Os últimos produtos que você abriu" products={recent} />
      <ProductPanel
        title="Escolhidos pelo que você viu"
        reason={`Combina com ${recent[0].name.split(" ").slice(0, 3).join(" ")} e o que você olhou depois`}
        products={picked}
      />
    </>
  );
}
