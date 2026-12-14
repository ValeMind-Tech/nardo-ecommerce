import { CategoryGrid } from "@/components/home/CategoryGrid";
import { DealOfTheDay, dealOfTheDay } from "@/components/home/DealOfTheDay";
import { IntentShortcuts } from "@/components/home/IntentShortcuts";
import { PersonalShelves } from "@/components/home/PersonalShelves";
import { ProductPanel } from "@/components/home/ProductPanel";
import { TrustRow } from "@/components/home/TrustRow";
import { VideoHero } from "@/components/home/VideoHero";
import { VideoShelf } from "@/components/home/VideoShelf";
import { SHELL } from "@/components/layout/shell";
import { filterProducts } from "@/lib/catalog";
import { discountPct } from "@/lib/recommend";

export default function HomePage() {
  const deal = dealOfTheDay();
  const bestSellers = filterProducts({ badge: "Mais Vendido" }).filter((p) => p.id !== deal.id);
  const deals = filterProducts({ ordenar: "ofertas" }).filter((p) => p.id !== deal.id && discountPct(p) >= 15);
  const fresh = filterProducts({ badge: "Novidade" });

  return (
    <>
      <VideoHero />
      <div className={SHELL}><VideoShelf /></div>

      <div className={`${SHELL} flex flex-col gap-3 pb-10 pt-3 sm:gap-5 sm:pt-5 lg:gap-8 lg:pb-14 lg:pt-8`}>
        <div className="nv-defer grid gap-3 sm:gap-5 lg:grid-cols-12 lg:gap-6">
          <DealOfTheDay className="lg:col-span-4" />
          <ProductPanel
            title="Mais vendidos"
            reason="Campeões de saída no balcão de Aparecida"
            href="/catalogo?badge=mais-vendido"
            products={bestSellers}
            width="narrow"
            className="lg:col-span-8"
          />
        </div>

        <IntentShortcuts />
        <div className="nv-defer">
          <CategoryGrid />
        </div>

        <ProductPanel
          className="nv-defer"
          title="Maiores descontos"
          reason="Do maior para o menor desconto sobre o preço de varejo"
          href="/catalogo?ordenar=ofertas"
          products={deals}
        />

        <ProductPanel
          className="nv-defer"
          title="Novidades"
          reason="Chegaram na última reposição"
          href="/catalogo?badge=novidade"
          products={fresh}
          width={fresh.length <= 4 ? "narrow" : "wide"}
        />

        <div className="nv-defer">
          <PersonalShelves />
        </div>
      </div>

      <div className="nv-defer">
        <TrustRow />
      </div>
    </>
  );
}
