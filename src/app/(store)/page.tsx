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
import { getCatalog, readStorefront } from "@/lib/db";
import { discountPct } from "@/lib/recommend";

export const dynamic = "force-dynamic";

export default function HomePage() {
  const catalog = getCatalog();
  const pinned = readStorefront().dealProductId;
  const deal = dealOfTheDay(catalog.products, pinned);
  const dealIsPinned = Boolean(pinned && deal?.id === pinned);
  const bestSellers = filterProducts(catalog.products, catalog.categories, { badge: "Mais Vendido" }).filter((p) => p.id !== deal?.id);
  const deals = filterProducts(catalog.products, catalog.categories, { ordenar: "ofertas" }).filter(
    (p) => p.id !== deal?.id && discountPct(p) >= 15,
  );
  const fresh = filterProducts(catalog.products, catalog.categories, { badge: "Novidade" });

  return (
    <>
      <VideoHero campaigns={catalog.campaigns} />
      <div className={SHELL}><VideoShelf /></div>

      <div className={`${SHELL} flex flex-col gap-3 pb-10 pt-3 sm:gap-5 sm:pt-5 lg:gap-8 lg:pb-14 lg:pt-8`}>
        <div className="nv-defer grid gap-3 sm:gap-5 lg:grid-cols-12 lg:gap-6">
          {deal ? <DealOfTheDay product={deal} pinned={dealIsPinned} className="lg:col-span-4" /> : null}
          <ProductPanel
            title="Mais vendidos"
            reason="Campeões de saída no balcão de Aparecida"
            href="/catalogo?badge=mais-vendido"
            products={bestSellers}
            width="narrow"
            className={deal ? "lg:col-span-8" : "lg:col-span-12"}
          />
        </div>

        <IntentShortcuts minOrder={catalog.store.wholesaleMinOrder} />
        <div className="nv-defer">
          <CategoryGrid categories={catalog.categories} categoryImages={catalog.categoryImages} />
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
        <TrustRow store={catalog.store} onlinePayments={catalog.payments.online} />
      </div>
    </>
  );
}
