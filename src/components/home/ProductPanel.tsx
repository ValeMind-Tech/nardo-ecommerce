import { ProductCard } from "@/components/catalog/ProductCard";
import { PanelCarousel } from "@/components/home/PanelCarousel";
import type { Product } from "@/lib/catalog-types";

/** Quantos cards cabem por linha: 5 no painel largo, 4 no painel de 2/3 ou quando a lista é curta. */
const WIDTH = {
  wide: "w-[calc((100cqw-24px)/2.15)] sm:w-[calc((100cqw-36px)/3.3)] lg:w-[calc((100cqw-48px)/5)]",
  narrow: "w-[calc((100cqw-24px)/2.15)] sm:w-[calc((100cqw-36px)/3.3)] lg:w-[calc((100cqw-36px)/4)]",
} as const;

export function ProductPanel({
  title,
  reason,
  href,
  linkLabel,
  products,
  width = "wide",
  eager = false,
  className,
}: {
  title: string;
  reason?: string;
  href?: string;
  linkLabel?: string;
  products: Product[];
  width?: keyof typeof WIDTH;
  eager?: boolean;
  className?: string;
}) {
  return (
    <PanelCarousel title={title} reason={reason} href={href} linkLabel={linkLabel} itemCount={products.length} className={className}>
      {products.map((product, i) => (
        <li key={product.id} className={`flex shrink-0 snap-start ${WIDTH[width]}`}>
          <ProductCard product={product} compact eager={eager && i < 4} />
        </li>
      ))}
    </PanelCarousel>
  );
}
