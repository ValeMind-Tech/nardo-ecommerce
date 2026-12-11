import Link from "next/link";
import { CATEGORIES } from "@/data/categories";
import { thumbOf, withBasePath } from "@/lib/assets";
import { filterProducts } from "@/lib/catalog";

/** Uma foto real por departamento: o produto mais relevante, sem repetir a mesma foto em dois quadros. */
function categoryPhotos() {
  const used = new Set<string>();
  return CATEGORIES.map((c) => {
    const list = filterProducts({ categoria: c.slug });
    const pick = list.find((p) => !used.has(p.image)) ?? list[0];
    if (pick) used.add(pick.image);
    return { category: c, image: pick?.image };
  });
}

export function CategoryGrid() {
  return (
    <section aria-labelledby="categorias-titulo" className="mk-panel px-3 py-4 sm:px-5 sm:py-5">
      <div className="flex items-baseline gap-4">
        <h2 id="categorias-titulo" className="text-[18px] font-semibold leading-tight lg:text-[20px]">
          Categorias
        </h2>
        <Link href="/catalogo" className="-my-3 ml-auto inline-flex min-h-11 items-center text-[14px] text-cobalt-700 hover:underline lg:ml-0">
          Mostrar todas as categorias
        </Link>
      </div>
      <ul className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3 lg:mt-4 lg:gap-5">
        {categoryPhotos().map(({ category, image }) => (
          <li key={category.slug}>
            <Link
              href={`/catalogo?categoria=${category.slug}`}
              className="group flex h-full items-center overflow-hidden rounded-[6px] border border-mk-line bg-white transition-shadow hover:shadow-[0_2px_8px_rgb(0_0_0/0.12)] max-sm:min-h-16 lg:h-[100px]"
            >
              <span className="flex shrink-0 items-center justify-center bg-[#f5f5f5] self-stretch max-sm:w-16 sm:w-[38%] lg:w-[106px]">
                {image ? (
                  <img
                    src={withBasePath(thumbOf(image))}
                    alt=""
                    width={160}
                    height={160}
                    loading="lazy"
                    className="aspect-square w-[76%] rounded-[4px] object-cover"
                  />
                ) : null}
              </span>
              <span className="min-w-0 px-2.5 py-2 text-[13px] leading-snug sm:px-3 text-mk-ink group-hover:text-cobalt-700 sm:text-[14px] lg:px-4 lg:text-[15px]">
                {category.name}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
