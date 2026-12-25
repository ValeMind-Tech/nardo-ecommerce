"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  Clapperboard,
  CreditCard,
  ExternalLink,
  Images,
  LayoutDashboard,
  LayoutGrid,
  LogOut,
  Menu,
  Package,
  Palette,
  Settings,
  ShoppingBag,
  Store,
  Ticket,
  UserRound,
  X,
} from "lucide-react";
import { logoutAction } from "@/app/admin/actions";

const NAV = [
  { href: "/admin", label: "Dashboard", icon: LayoutDashboard },
  { href: "/admin/pedidos", label: "Pedidos", icon: ShoppingBag },
  { href: "/admin/pagamentos", label: "Pagamentos", icon: CreditCard },
  { href: "/admin/vitrine", label: "Vitrine", icon: Store },
  { href: "/admin/produtos", label: "Produtos", icon: Package },
  { href: "/admin/categorias", label: "Categorias", icon: LayoutGrid },
  { href: "/admin/cupons", label: "Cupons", icon: Ticket },
  { href: "/admin/campanhas", label: "Campanhas", icon: Images },
  { href: "/admin/videos", label: "Vídeos", icon: Clapperboard },
  { href: "/admin/aparencia", label: "Aparência", icon: Palette },
  { href: "/admin/ajustes", label: "Ajustes", icon: Settings },
  { href: "/admin/conta", label: "Minha conta", icon: UserRound },
];

export function AdminShell({ storeName, children }: { storeName: string; children: React.ReactNode }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const active = (href: string) => (href === "/admin" ? pathname === "/admin" : pathname.startsWith(href));

  const nav = (
    <>
      <div className="flex items-center gap-3 px-2">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] bg-cobalt-700 font-display text-lg font-extrabold text-white">
          NV
        </span>
        <div className="min-w-0">
          <p className="truncate font-display text-[17px] font-bold leading-tight text-mk-ink">{storeName}</p>
          <p className="text-[12px] font-medium text-mk-soft">Painel da loja</p>
        </div>
      </div>

      <nav aria-label="Painel" className="mt-7 flex flex-col gap-1">
        {NAV.map(({ href, label, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            onClick={() => setOpen(false)}
            aria-current={active(href) ? "page" : undefined}
            className={`flex min-h-11 items-center gap-3 rounded-[12px] px-3 text-[14px] font-semibold transition-colors ${
              active(href) ? "bg-cobalt-700 text-white shadow-[0_6px_16px_rgb(18_48_122/0.18)]" : "text-mk-ink hover:bg-white"
            }`}
          >
            <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
            {label}
          </Link>
        ))}
      </nav>

      <div className="mt-auto flex flex-col gap-1 border-t border-mk-line pt-4">
        <Link
          href="/"
          target="_blank"
          className="flex min-h-11 items-center gap-3 rounded-[12px] px-3 text-[14px] font-semibold text-mk-ink transition-colors hover:bg-white"
        >
          <ExternalLink className="h-[18px] w-[18px]" aria-hidden="true" />
          Ver a loja
        </Link>
        <form action={logoutAction}>
          <button
            type="submit"
            className="flex min-h-11 w-full items-center gap-3 rounded-[12px] px-3 text-left text-[14px] font-semibold text-brick-600 transition-colors hover:bg-brick-50"
          >
            <LogOut className="h-[18px] w-[18px]" aria-hidden="true" />
            Sair do painel
          </button>
        </form>
      </div>
    </>
  );

  return (
    <div className="min-h-screen bg-[#eef3fb] text-mk-ink lg:grid lg:grid-cols-[264px_minmax(0,1fr)]">
      <aside className="sticky top-0 hidden h-screen flex-col overflow-y-auto border-r border-mk-line/80 bg-[#f7f9fe]/90 px-4 py-6 backdrop-blur lg:flex">
        {nav}
      </aside>

      <div className="min-w-0">
        <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-mk-line bg-[#f7f9fe]/95 px-4 backdrop-blur lg:hidden">
          <button
            type="button"
            onClick={() => setOpen(true)}
            aria-label="Abrir menu do painel"
            className="flex h-11 w-11 items-center justify-center rounded-[12px] text-mk-ink hover:bg-white"
          >
            <Menu className="h-5 w-5" aria-hidden="true" />
          </button>
          <span className="font-display text-[17px] font-bold">{storeName}</span>
          <span className="ml-auto rounded-full bg-white px-3 py-1 text-[12px] font-semibold text-mk-soft">Painel</span>
        </header>

        {open ? (
          <div className="fixed inset-0 z-50 lg:hidden">
            <button
              type="button"
              aria-label="Fechar menu"
              onClick={() => setOpen(false)}
              className="absolute inset-0 bg-cobalt-950/35 backdrop-blur-[2px]"
            />
            <div className="absolute inset-y-0 left-0 flex w-[286px] max-w-[86vw] flex-col overflow-y-auto bg-[#f7f9fe] px-4 py-6 shadow-2xl">
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Fechar menu"
                className="absolute right-3 top-4 flex h-10 w-10 items-center justify-center rounded-full text-mk-soft"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
              {nav}
            </div>
          </div>
        ) : null}

        <main className="mx-auto w-full max-w-[1180px] px-4 py-6 sm:px-6 lg:px-8 lg:py-9">{children}</main>
      </div>
    </div>
  );
}
