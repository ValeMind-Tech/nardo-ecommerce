import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { ProductCard } from "@/components/catalog/ProductCard";
import { CategoryMedallions } from "@/components/home/CategoryMedallions";
import { HeroSection } from "@/components/home/HeroSection";
import { StoreLocationSection } from "@/components/home/StoreLocationSection";
import { getAllProducts, getFeaturedProducts } from "@/lib/catalog";

export default function HomePage() {
  const featuredProducts = getFeaturedProducts();
  const offerProducts = getAllProducts()
    .filter((product) => !product.featured)
    .slice(0, 4);

  return (
    <>
      <HeroSection />
      <CategoryMedallions />

      <section aria-labelledby="mais-vendidos-heading" className="nv-section bg-[#f8fafc]">
        <div className="nv-container">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2
                id="mais-vendidos-heading"
                className="font-display text-3xl font-extrabold uppercase text-[#0b1f4b] sm:text-4xl"
              >
                Mais Vendidos no Atacado
              </h2>
              <p className="mt-1.5 text-sm text-[#475569] sm:text-base">
                Mercadorias de giro rápido com saída diária para lojistas, feirantes e clientes.
              </p>
            </div>
            <Link
              href="/catalogo"
              className="inline-flex items-center gap-1.5 text-sm font-bold text-[#164bb8] transition hover:text-[#103a94]"
            >
              Ver todos os produtos
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {featuredProducts.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        </div>
      </section>

      <section aria-labelledby="combos-ofertas-heading" className="nv-section-tight bg-[#eef2f8]">
        <div className="nv-container">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2
                id="combos-ofertas-heading"
                className="font-display text-3xl font-extrabold uppercase text-[#0b1f4b] sm:text-4xl"
              >
                Combos e Novidades da Semana
              </h2>
              <p className="mt-1.5 text-sm text-[#334155] sm:text-base">
                Boxes fechados e lançamentos recentes para aumentar sua margem na revenda.
              </p>
            </div>
            <Link
              href="/catalogo?ordenar=ofertas"
              className="inline-flex items-center gap-1.5 text-sm font-bold text-[#164bb8] transition hover:text-[#103a94]"
            >
              Ver todas as ofertas
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {offerProducts.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        </div>
      </section>

      <StoreLocationSection />
    </>
  );
}
