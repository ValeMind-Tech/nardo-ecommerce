import type { Metadata } from "next";
import { Bricolage_Grotesque, Figtree } from "next/font/google";
import { CartProvider } from "@/components/cart/CartProvider";
import { CartDrawer } from "@/components/cart/CartDrawer";
import { MobileTabBar } from "@/components/layout/MobileTabBar";
import { ShopperProvider } from "@/components/shopper/ShopperProvider";
import { DeliveryProvider } from "@/components/layout/Delivery";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { STORE } from "@/data/store";
import "./globals.css";
import "./mare.css";

const figtree = Figtree({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-figtree",
  display: "swap",
});

const bricolage = Bricolage_Grotesque({
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
  variable: "--font-bricolage",
  display: "swap",
});

export const metadata: Metadata = {
  title: `${STORE.name} | Preço de Atacado em Aparecida/SP`,
  description:
    "Catálogo oficial do Atacado Nardo e Vera em Aparecida/SP. Capas personalizadas, eletrônicos, perfumes árabes, brinquedos, make, ferramentas e utilidades com pedido rápido no WhatsApp.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR" suppressHydrationWarning className={`${figtree.variable} ${bricolage.variable}`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: "try{const t=localStorage.getItem('nv-theme');if(t==='night'||t==='mist')document.documentElement.dataset.theme=t}catch{}" }} />
      </head>
      <body className="flex min-h-screen flex-col text-mk-ink">
        <ShopperProvider>
          <CartProvider>
            <DeliveryProvider>
              <Header />
              <main className="flex-1">{children}</main>
            </DeliveryProvider>
            <Footer />
            <CartDrawer />
            <MobileTabBar />
          </CartProvider>
        </ShopperProvider>
      </body>
    </html>
  );
}
