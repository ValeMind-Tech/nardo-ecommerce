import type { Metadata } from "next";
import { CatalogProvider } from "@/components/catalog/CatalogProvider";
import { CartProvider } from "@/components/cart/CartProvider";
import { CartDrawer } from "@/components/cart/CartDrawer";
import { Footer } from "@/components/layout/Footer";
import { Header } from "@/components/layout/Header";
import { MobileTabBar } from "@/components/layout/MobileTabBar";
import { DeliveryProvider } from "@/components/layout/Delivery";
import { ShopperProvider } from "@/components/shopper/ShopperProvider";
import { getCatalog } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const { store } = getCatalog();
  return {
    title: `${store.name} | Preço de Atacado em ${store.city}`,
    description: `Catálogo oficial do ${store.name} em ${store.city}. Capas personalizadas, eletrônicos, perfumes árabes, brinquedos, make, ferramentas e utilidades com pedido rápido no WhatsApp.`,
  };
}

export default function StoreLayout({ children }: { children: React.ReactNode }) {
  const catalog = getCatalog();
  return (
    <CatalogProvider value={catalog}>
      <ShopperProvider>
        <CartProvider>
          <DeliveryProvider>
            <Header />
            <main className="flex-1">{children}</main>
            <Footer store={catalog.store} categories={catalog.categories} />
          </DeliveryProvider>
          <CartDrawer />
          <MobileTabBar />
        </CartProvider>
      </ShopperProvider>
    </CatalogProvider>
  );
}
