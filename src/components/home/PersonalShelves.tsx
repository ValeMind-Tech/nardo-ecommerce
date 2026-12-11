"use client";

import { useMemo } from "react";
import { ProductPanel } from "@/components/home/ProductPanel";
import { useShopper } from "@/components/shopper/ShopperProvider";
import { CATEGORY_AFFINITY } from "@/data/affinity";
import { getAllProducts, getProductById } from "@/lib/catalog";
import { affinityFor, rankProducts } from "@/lib/recommend";
import type { Product } from "@/data/products";

const byIds = (ids: string[]) => ids.map(getProductById).filter((p): p is Product => Boolean(p));

/** Prateleiras que só existem para quem já navegou ou comprou. */
export function PersonalShelves() {
  const { viewed, hydrated } = useShopper();

  const { recent, picked } = useMemo(() => {
    const recent = byIds(viewed);
    if (recent.length === 0) return { recent, picked: [] };
    const affinity = affinityFor(recent.map((p) => p.categorySlug), CATEGORY_AFFINITY);
    const seen = new Set(viewed);
    const picked = rankProducts(
      getAllProducts().filter((p) => !seen.has(p.id) && affinity.has(p.categorySlug)),
      "relevancia",
      { affinity },
    ).slice(0, 10);
    return { recent, picked };
  }, [viewed]);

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
