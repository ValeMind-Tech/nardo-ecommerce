import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronRight } from "lucide-react";
import { ProductCard } from "@/components/catalog/ProductCard";
import { ProductDetailClient } from "@/components/catalog/ProductDetailClient";
import { STORE } from "@/data/store";
import {
  getAllProducts,
  getCategoryBySlug,
  getProductBySlug,
  getRelatedProducts,
} from "@/lib/catalog";

export function generateStaticParams() {
  return getAllProducts().map((product) => ({ slug: product.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const product = getProductBySlug(slug);
  if (!product) {
    return { title: `Produto não encontrado | ${STORE.name}` };
  }
  return {
    title: `${product.name} | ${STORE.name}`,
    description: product.shortDescription,
  };
}

export default async function ProdutoPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const product = getProductBySlug(slug);
  if (!product) notFound();

  const category = getCategoryBySlug(product.categorySlug);
  const related = getRelatedProducts(product, 4);

  return (
    <div className="nv-container py-8 sm:py-12">
      <nav aria-label="Caminho de navegação" className="mb-6 flex flex-wrap items-center gap-1.5 text-xs font-medium text-[#475569]">
        <Link href="/" className="transition hover:text-[#164bb8]">
          Início
        </Link>
        <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
        <Link href="/catalogo" className="transition hover:text-[#164bb8]">
          Catálogo
        </Link>
        {category ? (
          <>
            <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            <Link
              href={`/catalogo?categoria=${category.slug}`}
              className="transition hover:text-[#164bb8]"
            >
              {category.name}
            </Link>
          </>
        ) : null}
        <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
        <span className="truncate font-semibold text-[#0b1f4b]">{product.name}</span>
      </nav>

      <ProductDetailClient product={product} />

      <section aria-labelledby="relacionados-heading" className="mt-16 border-t border-[#dce4f0] pt-12">
        <h2
          id="relacionados-heading"
          className="font-display text-3xl font-extrabold uppercase text-[#0b1f4b]"
        >
          Aproveite no mesmo pedido
        </h2>
        <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {related.map((item) => (
            <ProductCard key={item.id} product={item} />
          ))}
        </div>
      </section>
    </div>
  );
}
