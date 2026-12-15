import Link from "next/link";
import { Price } from "@/components/ui/Price";
import type { Product } from "@/lib/catalog-types";
import { responsiveImage } from "@/lib/assets";
import { discountPct } from "@/lib/recommend";

/** O produto em estoque com o maior desconto sobre o varejo, ou o fixado pelo painel. */
export function dealOfTheDay(products: readonly Product[], pinnedId?: string): Product | undefined {
  if (pinnedId) {
    const pinned = products.find((product) => product.id === pinnedId && product.inStock);
    if (pinned) return pinned;
  }
  const available = products.filter((product) => product.inStock);
  if (!available.length) return undefined;
  return available.reduce((best, product) => (discountPct(product) > discountPct(best) ? product : best));
}

export function DealOfTheDay({
  product,
  pinned = false,
  className = "",
}: {
  product: Product;
  pinned?: boolean;
  className?: string;
}) {
  const href = `/produto/${product.slug}`;

  return (
    <section aria-labelledby="oferta-do-dia" className={`mk-panel flex flex-col px-3 py-4 sm:px-5 sm:py-5 ${className}`}>
      <h2 id="oferta-do-dia" className="text-[18px] font-semibold leading-tight lg:text-[20px]">
        Oferta do dia
      </h2>
      <p className="text-[13px] text-mk-soft">{pinned ? "Escolhida pela loja hoje" : "Hoje, o maior desconto da loja"}</p>

      <Link href={href} className="group mt-3 grid flex-1 grid-cols-[8.5rem_minmax(0,1fr)] items-center gap-4 sm:grid-cols-[12rem_minmax(0,1fr)] lg:mt-4 lg:grid-cols-1 lg:content-start">
        <img
          {...responsiveImage(product.image, 800)}
          sizes="(min-width: 1024px) 272px, 192px"
          alt=""
          width={480}
          height={480}
          loading="lazy"
          className="aspect-square w-full rounded-[6px] object-cover lg:mx-auto lg:max-w-[17rem]"
        />
        <div className="min-w-0">
          {product.badge === "Mais Vendido" ? (
            <span className="mb-1.5 inline-block rounded-[3px] bg-mk-hot px-1.5 py-0.5 text-[11px] font-bold leading-4 text-white">
              MAIS VENDIDO
            </span>
          ) : null}
          <p className="line-clamp-2 text-[14px] leading-snug text-mk-ink group-hover:text-cobalt-700 lg:text-[15px]">{product.name}</p>
          <div className="mt-2">
            <Price value={product.price} compareAt={product.compareAtPrice} size="lg" />
          </div>
          <p className="mt-1 text-[13px] text-mk-soft">
            {product.unitLabel}
            {product.minSuggestedQty ? `, sugerido a partir de ${product.minSuggestedQty} un.` : ""}
          </p>
          <p className="mt-1 text-[13px] font-semibold text-mk-deal">Retire hoje na loja</p>
        </div>
      </Link>

      <Link
        href={href}
        className="mt-4 flex min-h-11 items-center justify-center rounded-[4px] bg-mk-action-tint text-[14px] font-semibold text-cobalt-700 transition-colors hover:bg-cobalt-100"
      >
        Ver oferta
      </Link>
    </section>
  );
}
