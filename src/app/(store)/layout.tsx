import type { Metadata } from "next";
import { CustomerProvider } from "@/components/account/CustomerProvider";
import { CatalogProvider } from "@/components/catalog/CatalogProvider";
import { CartProvider } from "@/components/cart/CartProvider";
import { CartDrawer } from "@/components/cart/CartDrawer";
import { Footer } from "@/components/layout/Footer";
import { Header } from "@/components/layout/Header";
import { MobileTabBar } from "@/components/layout/MobileTabBar";
import { DeliveryProvider } from "@/components/layout/Delivery";
import { ShopperProvider } from "@/components/shopper/ShopperProvider";
import { customerAreaEnabled } from "@/lib/customer-guard";
import { currentCustomer } from "@/lib/customer-page";
import { getCatalog } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const { store } = getCatalog();
  return {
    title: `${store.name} | Preço de Atacado em ${store.city}`,
    description: `Catálogo oficial do ${store.name} em ${store.city}. Capas personalizadas, eletrônicos, perfumes árabes, brinquedos, make, ferramentas e utilidades com pedido rápido no WhatsApp.`,
  };
}

export default async function StoreLayout({ children }: { children: React.ReactNode }) {
  const catalog = getCatalog();
  const accountEnabled = customerAreaEnabled();
  const initialCustomer = accountEnabled ? await currentCustomer() : null;

  return (
    <CatalogProvider value={catalog}>
      <CustomerProvider enabled={accountEnabled} initialCustomer={initialCustomer}>
        <ShopperProvider>
          <CartProvider>
            <DeliveryProvider>
              <Header />
              <main className="flex-1">{children}</main>
              <Footer store={catalog.store} categories={catalog.categories} accountEnabled={accountEnabled} />
            </DeliveryProvider>
            <CartDrawer />
            <MobileTabBar />
          </CartProvider>
        </ShopperProvider>
      </CustomerProvider>
    </CatalogProvider>
  );
}
