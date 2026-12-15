import Link from "next/link";
import { ArrowDown, ArrowUp, Pencil, Sparkles, Star, Tag, TrendingUp } from "lucide-react";
import { PageHeader } from "@/components/admin/PageHeader";
import { StorefrontForm } from "@/components/admin/StorefrontForm";
import { SuccessBanner } from "@/components/admin/FormParts";
import { moveProductAction } from "@/app/admin/actions";
import { listProducts, readStorefront } from "@/lib/db";
import { formatBRL } from "@/lib/catalog";
import { discountPct } from "@/lib/recommend";

export const dynamic = "force-dynamic";

const badgeHref = (value: string) => `/admin/produtos?selo=${encodeURIComponent(value)}`;

const SHELVES = [
  {
    icon: TrendingUp,
    title: "Mais vendidos",
    text: "Produtos com o selo “Mais Vendido”. A home mostra os campeões de saída.",
    href: badgeHref("Mais Vendido"),
    action: "Escolher mais vendidos",
  },
  {
    icon: Tag,
    title: "Maiores descontos",
    text: "Vem do preço de varejo (riscado) de cada produto. Quanto maior a diferença, mais alto aparece.",
    href: "/admin/produtos?ofertas=1",
    action: "Ver produtos em oferta",
  },
  {
    icon: Star,
    title: "Novidades",
    text: "Produtos marcados com o selo “Novidade”, na ordem da vitrine.",
    href: badgeHref("Novidade"),
    action: "Escolher novidades",
  },
];

export default async function AdminStorefrontPage({
  searchParams,
}: {
  searchParams: Promise<{ salvo?: string; ordem?: string }>;
}) {
  const { salvo, ordem } = await searchParams;
  const products = listProducts();
  const { dealProductId } = readStorefront();
  const pinned = products.find((product) => product.id === dealProductId);
  const inStock = products.filter((product) => product.inStock);
  const discount = (product: (typeof products)[number]) => discountPct(product);

  return (
    <>
      <PageHeader
        title="Vitrine"
        description="Como a home se organiza: oferta do dia, ordem dos produtos e as prateleiras que a loja monta sozinha."
      />

      <div className="mt-4">
        <SuccessBanner
          message={
            salvo
              ? "Vitrine salva. A home já está usando a nova oferta."
              : ordem
                ? "Ordem da vitrine atualizada."
                : undefined
          }
        />
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="flex flex-col gap-5">
          <StorefrontForm products={products} dealProductId={dealProductId} />

          <section className="rounded-[18px] border border-mk-line bg-white p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="font-display text-[18px] font-bold text-mk-ink">Ordem dos produtos</h2>
                <p className="mt-0.5 text-[13px] leading-5 text-mk-soft">
                  A ordem vale para o catálogo e para as prateleiras. Use as setas para subir ou descer.
                </p>
              </div>
              <Link href="/catalogo" target="_blank" className="text-[13px] font-semibold text-cobalt-700 hover:underline">
                Ver catálogo
              </Link>
            </div>

            <ol className="mt-4 flex flex-col divide-y divide-mk-line">
              {products.map((product, index) => (
                <li key={product.id} className="flex items-center gap-3 py-2.5">
                  <span className="w-6 shrink-0 text-right text-[12px] font-semibold tabular-nums text-mk-soft">{index + 1}</span>
                  <div className="h-11 w-11 shrink-0 overflow-hidden rounded-[10px] border border-mk-line bg-[#eef3fb]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={product.image} alt="" className="h-full w-full object-cover" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[14px] font-semibold text-mk-ink">{product.name}</p>
                    <p className="text-[12px] text-mk-soft">
                      {formatBRL(product.price)}
                      {discount(product) > 0 ? ` · ${discount(product)}% off` : ""}
                      {product.inStock ? "" : " · sob consulta"}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center">
                    <form action={moveProductAction}>
                      <input type="hidden" name="id" value={product.id} />
                      <input type="hidden" name="direction" value="up" />
                      <input type="hidden" name="origin" value="vitrine" />
                      <button
                        type="submit"
                        disabled={index === 0}
                        aria-label={`Subir ${product.name}`}
                        className="flex h-9 w-9 items-center justify-center rounded-[8px] text-mk-soft transition-colors hover:bg-[#f2f5fb] hover:text-mk-ink disabled:pointer-events-none disabled:opacity-30"
                      >
                        <ArrowUp className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </form>
                    <form action={moveProductAction}>
                      <input type="hidden" name="id" value={product.id} />
                      <input type="hidden" name="direction" value="down" />
                      <input type="hidden" name="origin" value="vitrine" />
                      <button
                        type="submit"
                        disabled={index === products.length - 1}
                        aria-label={`Descer ${product.name}`}
                        className="flex h-9 w-9 items-center justify-center rounded-[8px] text-mk-soft transition-colors hover:bg-[#f2f5fb] hover:text-mk-ink disabled:pointer-events-none disabled:opacity-30"
                      >
                        <ArrowDown className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </form>
                    <Link
                      href={`/admin/produtos/${product.id}`}
                      aria-label={`Editar ${product.name}`}
                      className="flex h-9 w-9 items-center justify-center rounded-[8px] text-cobalt-700 transition-colors hover:bg-cobalt-50"
                    >
                      <Pencil className="h-4 w-4" aria-hidden="true" />
                    </Link>
                  </div>
                </li>
              ))}
            </ol>
          </section>
        </div>

        <div className="flex flex-col gap-4">
          <section className="rounded-[18px] border border-mk-line bg-white p-5">
            <h2 className="font-display text-[17px] font-bold text-mk-ink">Oferta do dia agora</h2>
            {pinned && pinned.inStock ? (
              <div className="mt-3 flex items-center gap-3">
                <div className="h-14 w-14 shrink-0 overflow-hidden rounded-[12px] border border-mk-line bg-[#eef3fb]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={pinned.image} alt="" className="h-full w-full object-cover" />
                </div>
                <div className="min-w-0">
                  <p className="truncate text-[14px] font-semibold text-mk-ink">{pinned.name}</p>
                  <p className="text-[12px] text-mk-soft">Fixa · {formatBRL(pinned.price)}</p>
                </div>
              </div>
            ) : (
              <p className="mt-2 text-[13px] leading-5 text-mk-soft">
                Automática: hoje a home escolhe sozinha o produto com maior desconto.
              </p>
            )}
          </section>

          <section className="rounded-[18px] border border-mk-line bg-white p-5">
            <h2 className="font-display text-[17px] font-bold text-mk-ink">Prateleiras automáticas</h2>
            <p className="mt-1 text-[13px] leading-5 text-mk-soft">
              Cada prateleira da home usa um selo ou o preço de varejo. Configure direto no produto.
            </p>
            <ul className="mt-3 flex flex-col gap-3">
              {SHELVES.map(({ icon: Icon, title, text, href, action }) => (
                <li key={title} className="rounded-[12px] bg-[#f7f9fe] p-3">
                  <p className="flex items-center gap-2 text-[13px] font-semibold text-mk-ink">
                    <Icon className="h-4 w-4 text-cobalt-700" aria-hidden="true" />
                    {title}
                  </p>
                  <p className="mt-1 text-[12px] leading-4 text-mk-soft">{text}</p>
                  <Link href={href} className="mt-1.5 inline-flex min-h-8 items-center text-[12px] font-semibold text-cobalt-700 hover:underline">
                    {action}
                  </Link>
                </li>
              ))}
            </ul>
          </section>

          <section className="rounded-[18px] border border-dashed border-cobalt-200 bg-cobalt-50/60 p-5">
            <p className="flex items-center gap-2 text-[14px] font-semibold text-mk-ink">
              <Sparkles className="h-4 w-4 text-cobalt-700" aria-hidden="true" />
              {inStock.length} produtos na vitrine
            </p>
            <p className="mt-1 text-[12px] leading-5 text-mk-soft">
              Produtos sob consulta ficam fora da home, mas continuam no catálogo para o cliente pedir pelo WhatsApp.
            </p>
          </section>
        </div>
      </div>
    </>
  );
}
