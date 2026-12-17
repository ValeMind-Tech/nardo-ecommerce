import Link from "next/link";
import type { Category } from "@/lib/catalog-types";
import { thumbOf, withBasePath } from "@/lib/assets";

export function CategoryGrid({ categories, categoryImages }: { categories: Category[]; categoryImages: Record<string, string | null> }) {
  const roots = categories.filter((category) => !category.parentSlug);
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
        {roots.map((category) => {
          const image = categoryImages[category.slug];
          const children = categories.filter((item) => item.parentSlug === category.slug);
          return (
            <li
              key={category.slug}
              className="flex h-full flex-col overflow-hidden rounded-[6px] border border-mk-line bg-white transition-shadow hover:shadow-[0_2px_8px_rgb(0_0_0/0.12)]"
            >
              <Link href={`/catalogo?categoria=${category.slug}`} className="group/root flex flex-1 items-center max-sm:min-h-16 lg:h-[100px]">
                <span className="flex shrink-0 items-center justify-center self-stretch bg-[#f5f5f5] max-sm:w-16 sm:w-[38%] lg:w-[106px]">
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
                <span className="min-w-0 px-2.5 py-2 text-[13px] leading-snug text-mk-ink group-hover/root:text-cobalt-700 sm:px-3 sm:text-[14px] lg:px-4 lg:text-[15px]">
                  {category.name}
                </span>
              </Link>
              {children.length > 0 ? (
                <div className="flex flex-wrap gap-1 border-t border-mk-line bg-[#fbfdff] px-2 py-1.5 sm:px-2.5">
                  {children.map((child) => (
                    <Link
                      key={child.slug}
                      href={`/catalogo?categoria=${child.slug}`}
                      className="rounded-full bg-mk-action-tint px-2 py-0.5 text-[11px] font-semibold leading-4 text-cobalt-700 transition-colors hover:bg-cobalt-100"
                    >
                      {child.shortName || child.name}
                    </Link>
                  ))}
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
