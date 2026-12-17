import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronRight } from "lucide-react";
import { ProductShelf } from "@/components/catalog/ProductShelf";
import { RecordView } from "@/components/shopper/ShopperProvider";
import { ProductDetailClient } from "@/components/catalog/ProductDetailClient";
import { getRelatedProducts } from "@/lib/catalog";
import { findProductBySlug, getCatalog } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const product = findProductBySlug(slug);
  const { store } = getCatalog();
  if (!product) {
    return { title: `Produto não encontrado | ${store.name}` };
  }
  return {
    title: `${product.name} | ${store.name}`,
    description: product.shortDescription,
  };
}

const crumb = "inline-flex min-h-11 items-center text-cobalt-700 hover:text-cobalt-900 hover:underline";

export default async function ProdutoPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const product = findProductBySlug(slug);
  if (!product) notFound();

  const catalog = getCatalog();
  const category = catalog.categories.find((item) => item.slug === product.categorySlug);
  const parentCategory = category?.parentSlug
    ? catalog.categories.find((item) => item.slug === category.parentSlug)
    : undefined;
  const related = getRelatedProducts(catalog.products, product, 10);

  return (
    <div className="pb-6 sm:pt-2">
      <div className="mx-auto w-full max-w-[80rem] sm:px-[clamp(1.25rem,3vw,2rem)]">
        <nav aria-label="Caminho de navegação" className="hidden sm:block">
          <ol className="flex flex-wrap items-center gap-x-1.5 text-[13px] text-mk-soft">
            <li>
              <Link href="/" className={crumb}>
                Início
              </Link>
            </li>
            <li aria-hidden="true">
              <ChevronRight className="h-3.5 w-3.5" />
            </li>
            <li>
              <Link href="/catalogo" className={crumb}>
                Catálogo
              </Link>
            </li>
            {parentCategory ? (
              <>
                <li aria-hidden="true">
                  <ChevronRight className="h-3.5 w-3.5" />
                </li>
                <li>
                  <Link href={`/catalogo?categoria=${parentCategory.slug}`} className={crumb}>
                    {parentCategory.name}
                  </Link>
                </li>
              </>
            ) : null}
            {category ? (
              <>
                <li aria-hidden="true">
                  <ChevronRight className="h-3.5 w-3.5" />
                </li>
                <li>
                  <Link href={`/catalogo?categoria=${category.slug}`} className={crumb}>
                    {category.name}
                  </Link>
                </li>
              </>
            ) : null}
            <li aria-hidden="true">
              <ChevronRight className="h-3.5 w-3.5" />
            </li>
            <li aria-current="page" className="max-w-[40ch] truncate">
              {product.name}
            </li>
          </ol>
        </nav>

        <div className="sm:mt-1">
          <ProductDetailClient product={product} />
        </div>
      </div>

      <RecordView productId={product.id} />
      <div className="mt-3">
        <ProductShelf
          title="Aproveite no mesmo pedido"
          reason={`Primeiro mais ${category?.shortName ?? "itens"}, depois o que costuma sair junto`}
          href={`/catalogo?categoria=${product.categorySlug}`}
          products={related}
        />
      </div>
    </div>
  );
}
