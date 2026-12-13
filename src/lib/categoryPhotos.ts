import { CATEGORIES } from "@/data/categories";
import { filterProducts } from "@/lib/catalog";

/** Uma foto real por departamento: o produto mais relevante, sem repetir a mesma foto em dois quadros. */
export function categoryPhotos() {
  const used = new Set<string>();
  return CATEGORIES.map((c) => {
    const list = filterProducts({ categoria: c.slug });
    const pick = list.find((p) => !used.has(p.image)) ?? list[0];
    if (pick) used.add(pick.image);
    return { category: c, image: pick?.image };
  });
}
