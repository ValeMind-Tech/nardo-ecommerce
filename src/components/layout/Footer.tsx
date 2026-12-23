import Link from "next/link";
import { SHELL } from "@/components/layout/shell";
import { StoreStatus } from "@/components/ui/StoreStatus";
import type { Category, StoreInfo } from "@/lib/catalog-types";
import { buildGeneralWhatsAppUrl } from "@/lib/whatsapp";

const SHOP = [
  { href: "/catalogo", label: "Todo o catálogo" },
  { href: "/catalogo?ordenar=ofertas", label: "Ofertas" },
  { href: "/catalogo?badge=mais-vendido", label: "Mais vendidos" },
  { href: "/catalogo?badge=novidade", label: "Novidades" },
  { href: "/catalogo?ate=20", label: "Até R$ 20" },
  { href: "/videos", label: "Explorar vídeos" },
];

const ORDER = [
  { href: "/lista", label: "Minha lista" },
  { href: "/checkout", label: "Finalizar pedido" },
  { href: "/#como-funciona", label: "Como funciona" },
];

const heading = "text-[14px] font-semibold text-mk-ink";
const link = "inline-flex min-h-11 items-center lg:min-h-8 text-[13px] text-mk-soft hover:text-cobalt-700 hover:underline";
const childLink = "inline-flex min-h-10 items-center lg:min-h-7 text-[12px] text-mk-soft hover:text-cobalt-700 hover:underline";

export function Footer({
  store,
  categories,
  accountEnabled = false,
}: {
  store: StoreInfo;
  categories: Category[];
  accountEnabled?: boolean;
}) {
  const roots = categories.filter((category) => !category.parentSlug);
  return (
    <footer className="border-t border-mk-line bg-white text-mk-ink">
      <div className={`${SHELL} grid grid-cols-2 gap-x-6 gap-y-8 py-10 sm:grid-cols-4 lg:py-12`}>
        <nav aria-label="Comprar">
          <h2 className={heading}>Comprar</h2>
          <ul className="mt-2">
            {SHOP.map((item) => (
              <li key={item.href}>
                <Link href={item.href} className={link}>
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <nav aria-label="Departamentos">
          <h2 className={heading}>Departamentos</h2>
          <ul className="mt-2">
            {roots.map((c) => {
              const children = categories.filter((category) => category.parentSlug === c.slug);
              return (
                <li key={c.slug}>
                  <Link href={`/catalogo?categoria=${c.slug}`} className={link}>
                    {c.name}
                  </Link>
                  {children.length > 0 ? (
                    <ul className="ml-3 border-l border-mk-line pl-2">
                      {children.map((child) => (
                        <li key={child.slug}>
                          <Link href={`/catalogo?categoria=${child.slug}`} className={childLink}>
                            {child.name}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </nav>

        <nav aria-label="Seu pedido">
          <h2 className={heading}>Seu pedido</h2>
          <ul className="mt-2">
            {ORDER.map((item) => (
              <li key={item.href}>
                <Link href={item.href} className={link}>
                  {item.label}
                </Link>
              </li>
            ))}
            {accountEnabled ? (
              <>
                <li>
                  <Link href="/conta" className={link}>
                    Minha conta
                  </Link>
                </li>
                <li>
                  <Link href="/termos" className={link}>
                    Termos de uso
                  </Link>
                </li>
                <li>
                  <Link href="/privacidade" className={link}>
                    Política de privacidade
                  </Link>
                </li>
              </>
            ) : null}
            <li>
              <a href={buildGeneralWhatsAppUrl(store)} target="_blank" rel="noreferrer" className={link}>
                Chamar no WhatsApp
              </a>
            </li>
            <li>
              <a href={store.instagramUrl} target="_blank" rel="noreferrer" className={link}>
                Instagram {store.instagramHandle}
              </a>
            </li>
          </ul>
        </nav>

        <div className="max-sm:col-span-2">
          <h2 className={heading}>Loja física</h2>
          <address className="mt-3 space-y-3 text-[13px] not-italic leading-relaxed text-mk-soft">
            <a href={store.mapsUrl} target="_blank" rel="noreferrer" className="block hover:text-cobalt-700 hover:underline">
              {store.address}
            </a>
            <span className="block">
              {store.hoursWeek}
              <br />
              {store.hoursSunday}
            </span>
            <span className="block text-[13px]">
              <StoreStatus tone="light" />
            </span>
            <span className="tabular-nums block">
              WhatsApp {store.whatsappDisplay}
              <br />
              Alternativo {store.secondaryPhone}
            </span>
          </address>
        </div>
      </div>

      <div className="border-t border-mk-line">
        <div className={`${SHELL} flex flex-col gap-1 py-4 text-[12px] text-mk-soft sm:flex-row sm:justify-between`}>
          <p>
            © {new Date().getFullYear()} {store.name}. {store.city}.
          </p>
          <p>Preços e estoque confirmados pela loja no WhatsApp antes de fechar o pedido.</p>
        </div>
      </div>
    </footer>
  );
}
