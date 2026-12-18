"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Heart, House, LayoutGrid, ShoppingCart, UserRound } from "lucide-react";
import { useCustomer } from "@/components/account/CustomerProvider";
import { useCart } from "@/components/cart/CartProvider";
import { useShopper } from "@/components/shopper/ShopperProvider";
import { ExploreIcon } from "@/components/video/ExploreIcon";
import { formatBRL } from "@/lib/catalog";

// Altura total de 57px (1 de borda, 12 de respiro, 44 de alvo): o feed de /videos desconta exatamente isso.
const tab =
  "flex min-h-11 flex-1 flex-col items-center justify-center gap-0.5 rounded-[4px] text-[11px] font-medium transition-transform active:scale-95";

const Badge = ({ children }: { children: React.ReactNode }) => (
  <span className="tabular-nums absolute -right-2.5 -top-1.5 min-w-4 rounded-full bg-cobalt-700 px-1 text-center text-[10px] font-bold leading-4 text-white">
    {children}
  </span>
);

export function MobileTabBar() {
  const pathname = usePathname();
  const { enabled: accountEnabled, customer } = useCustomer();
  const { subtotal, totalUnits, openCart, hydrated } = useCart();
  const { saved } = useShopper();
  const color = (active: boolean) => (active ? "text-cobalt-700 font-semibold" : "text-mk-soft");
  const onVideos = pathname.startsWith("/videos");
  const onAccount = pathname.startsWith("/conta");

  // A página de produto tem a própria barra de compra no lugar desta.
  if (pathname.startsWith("/produto/")) return null;

  return (
    <nav
      aria-label="Navegação principal"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-mk-line bg-white px-2 pb-[env(safe-area-inset-bottom)] shadow-[0_-1px_2px_rgb(0_0_0/0.06)] lg:hidden"
    >
      <div className={`mx-auto flex max-w-lg items-stretch py-1.5 ${accountEnabled ? "gap-0.5" : "gap-1"}`}>
        <Link href="/" aria-current={pathname === "/" ? "page" : undefined} className={`${tab} ${color(pathname === "/")}`}>
          <House className="h-5 w-5" strokeWidth={pathname === "/" ? 2.25 : 1.75} aria-hidden="true" />
          Início
        </Link>
        <Link href="/videos" aria-current={onVideos ? "page" : undefined} className={`${tab} ${color(onVideos)}`}>
          <ExploreIcon active={onVideos} className="h-5 w-5" />
          Explorar
        </Link>
        <Link
          href="/catalogo"
          aria-current={pathname.startsWith("/catalogo") ? "page" : undefined}
          className={`${tab} ${color(pathname.startsWith("/catalogo"))}`}
        >
          <LayoutGrid className="h-5 w-5" strokeWidth={pathname.startsWith("/catalogo") ? 2.25 : 1.75} aria-hidden="true" />
          Catálogo
        </Link>
        <Link
          href="/lista"
          aria-current={pathname.startsWith("/lista") ? "page" : undefined}
          className={`${tab} ${color(pathname.startsWith("/lista"))}`}
        >
          <span className="relative">
            <Heart className="h-5 w-5" strokeWidth={pathname.startsWith("/lista") ? 2.25 : 1.75} aria-hidden="true" />
            {saved.length > 0 ? <Badge>{saved.length}</Badge> : null}
          </span>
          Lista
        </Link>
        {accountEnabled ? (
          <Link
            href={customer ? "/conta" : "/conta/entrar"}
            aria-label={customer ? "Minha conta" : "Entrar na conta"}
            aria-current={onAccount ? "page" : undefined}
            className={`${tab} ${color(onAccount)}`}
          >
            <UserRound className="h-5 w-5" strokeWidth={onAccount ? 2.25 : 1.75} aria-hidden="true" />
            {customer ? "Conta" : "Entrar"}
          </Link>
        ) : null}
        <button type="button" onClick={openCart} className={`${tab} text-mk-ink`}>
          <span className="relative">
            <ShoppingCart className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
            {hydrated && totalUnits > 0 ? <Badge>{totalUnits}</Badge> : null}
          </span>
          <span className="tabular-nums">{hydrated && subtotal > 0 ? formatBRL(subtotal) : "Pedido"}</span>
        </button>
      </div>
    </nav>
  );
}
