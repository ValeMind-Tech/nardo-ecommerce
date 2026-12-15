import Link from "next/link";
import { ArrowDown, ArrowUp, Pencil, Plus } from "lucide-react";
import { PageHeader } from "@/components/admin/PageHeader";
import { ProductFilters } from "@/components/admin/ProductFilters";
import { DeleteButton, SuccessBanner } from "@/components/admin/FormParts";
import { deleteProductAction, duplicateProductAction, moveProductAction } from "@/app/admin/actions";
import { listCategories, listProducts } from "@/lib/db";
import { formatBRL } from "@/lib/catalog";
import { discountPct } from "@/lib/recommend";

export const dynamic = "force-dynamic";

const SORTS = new Set(["ordem", "nome", "menor-preco", "maior-preco", "desconto"]);

export default async function AdminProductsPage({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string;
    categoria?: string;
    status?: string;
    selo?: string;
    ofertas?: string;
    ordenar?: string;
    salvo?: string;
    excluido?: string;
    copiado?: string;
  }>;
}) {
  const params = await searchParams;
  const q = (params.q ?? "").trim();
  const categoria = params.categoria ?? "";
  const status = params.status ?? "";
  const selo = params.selo ?? "";
  const ofertas = params.ofertas ?? "";
  const ordenar = params.ordenar && SORTS.has(params.ordenar) ? params.ordenar : "ordem";

  const categories = listCategories();
  const categoryName = new Map(categories.map((category) => [category.slug, category.name]));
  const all = listProducts();

  const needle = q.toLowerCase();
  const filtered = all.filter((product) => {
    const category = categoryName.get(product.categorySlug) ?? "";
    const matchesText =
      !needle || [product.name, product.sku, category].some((value) => value.toLowerCase().includes(needle));
    const matchesCategory = !categoria || product.categorySlug === categoria;
    const matchesStatus = status === "publicado" ? product.inStock : status === "oculto" ? !product.inStock : true;
    const matchesBadge = selo === "sem" ? !product.badge : selo ? product.badge === selo : true;
    const matchesOffer = ofertas === "1" ? (product.compareAtPrice ?? 0) > product.price : true;
    return matchesText && matchesCategory && matchesStatus && matchesBadge && matchesOffer;
  });

  const products = [...filtered].sort((a, b) => {
    if (ordenar === "nome") return a.name.localeCompare(b.name, "pt-BR");
    if (ordenar === "menor-preco") return a.price - b.price;
    if (ordenar === "maior-preco") return b.price - a.price;
    if (ordenar === "desconto") return discountPct(b) - discountPct(a);
    return 0;
  });

  const hasFilters = Boolean(q || categoria || status || selo || ofertas);
  const canReorder = !hasFilters && ordenar === "ordem";

  const banner = params.salvo
    ? `Produto “${params.salvo}” salvo. A loja já mostra a atualização.`
    : params.excluido
      ? "Produto excluído."
      : params.copiado
        ? "Produto duplicado. Ajuste os dados da cópia."
        : undefined;

  return (
    <>
      <PageHeader
        title="Produtos"
        description="Cadastre, filtre e ordene o catálogo. Tudo que você mudar aqui aparece na loja na hora."
        action={
          <Link
            href="/admin/produtos/novo"
            className="inline-flex min-h-11 items-center gap-2 rounded-[12px] bg-cobalt-700 px-4 text-[14px] font-semibold text-white transition-colors hover:bg-cobalt-800"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Novo produto
          </Link>
        }
      />

      <div className="mt-4">
        <SuccessBanner message={banner} />
      </div>

      <ProductFilters
        categories={categories}
        q={q}
        categoria={categoria}
        status={status}
        selo={selo}
        ofertas={ofertas}
        ordenar={ordenar}
        total={all.length}
        resultCount={products.length}
      />

      {canReorder ? (
        <p className="mt-2 px-1 text-[12px] text-mk-soft">
          Use as setas para mudar a ordem do catálogo. Para uma visão maior, abra{" "}
          <Link href="/admin/vitrine" className="font-semibold text-cobalt-700 hover:underline">
            Vitrine
          </Link>
          .
        </p>
      ) : null}

      {products.length === 0 ? (
        <div className="mt-4 rounded-[18px] border border-dashed border-mk-line bg-white px-6 py-14 text-center">
          <p className="font-display text-[18px] font-bold text-mk-ink">Nenhum produto encontrado</p>
          <p className="mt-1 text-[14px] text-mk-soft">
            {hasFilters ? "Ajuste os filtros ou limpe a busca para ver o catálogo inteiro." : "Cadastre o primeiro produto para começar."}
          </p>
          {hasFilters ? (
            <Link
              href="/admin/produtos"
              className="mt-4 inline-flex min-h-10 items-center rounded-[10px] bg-cobalt-700 px-4 text-[13px] font-semibold text-white hover:bg-cobalt-800"
            >
              Limpar filtros
            </Link>
          ) : null}
        </div>
      ) : (
        <ul className="mt-4 flex flex-col gap-3">
          {products.map((product, index) => (
            <li
              key={product.id}
              className="grid grid-cols-[64px_minmax(0,1fr)] items-center gap-4 rounded-[18px] border border-mk-line bg-white p-3 sm:grid-cols-[64px_minmax(0,1fr)_150px_120px_auto] sm:gap-5 sm:p-4"
            >
              <div className="h-16 w-16 overflow-hidden rounded-[12px] border border-mk-line bg-[#eef3fb]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={product.image} alt="" className="h-full w-full object-cover" />
              </div>
              <div className="min-w-0">
                <p className="truncate font-semibold text-mk-ink">{product.name}</p>
                <p className="mt-0.5 text-[12px] text-mk-soft">
                  {product.sku} · {categoryName.get(product.categorySlug) ?? product.categorySlug}
                </p>
                <p className="mt-1 flex flex-wrap items-center gap-2 text-[12px]">
                  <span className="font-semibold tabular-nums text-mk-ink sm:hidden">{formatBRL(product.price)}</span>
                  {product.inStock ? (
                    <span className="rounded-full bg-mk-deal/[0.08] px-2 py-0.5 font-semibold text-mk-deal">Em estoque</span>
                  ) : (
                    <span className="rounded-full bg-brick-50 px-2 py-0.5 font-semibold text-brick-600">Sob consulta</span>
                  )}
                  {product.badge ? (
                    <span className="rounded-full bg-gold-300/25 px-2 py-0.5 font-semibold text-gold-800">{product.badge}</span>
                  ) : null}
                  {discountPct(product) > 0 ? (
                    <span className="rounded-full bg-brick-50 px-2 py-0.5 font-semibold text-brick-600">
                      {discountPct(product)}% off
                    </span>
                  ) : null}
                </p>
              </div>
              <p className="hidden text-[14px] font-semibold tabular-nums text-mk-ink sm:block">{formatBRL(product.price)}</p>
              <p className="hidden text-[13px] text-mk-soft sm:block">{product.inStock ? "Publicado" : "Oculto"}</p>
              <div className="col-span-2 flex flex-wrap items-center justify-end gap-1 border-t border-mk-line pt-2 sm:col-span-1 sm:border-0 sm:pt-0">
                {canReorder ? (
                  <span className="mr-1 flex items-center">
                    <form action={moveProductAction}>
                      <input type="hidden" name="id" value={product.id} />
                      <input type="hidden" name="direction" value="up" />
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
                      <button
                        type="submit"
                        disabled={index === products.length - 1}
                        aria-label={`Descer ${product.name}`}
                        className="flex h-9 w-9 items-center justify-center rounded-[8px] text-mk-soft transition-colors hover:bg-[#f2f5fb] hover:text-mk-ink disabled:pointer-events-none disabled:opacity-30"
                      >
                        <ArrowDown className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </form>
                  </span>
                ) : null}
                <Link
                  href={`/admin/produtos/${product.id}`}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-[10px] px-2.5 text-[13px] font-semibold text-cobalt-700 hover:bg-cobalt-50"
                >
                  <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                  Editar
                </Link>
                <form action={duplicateProductAction}>
                  <input type="hidden" name="id" value={product.id} />
                  <button
                    type="submit"
                    className="inline-flex min-h-9 items-center rounded-[10px] px-2.5 text-[13px] font-semibold text-mk-soft hover:bg-[#f2f5fb] hover:text-mk-ink"
                  >
                    Duplicar
                  </button>
                </form>
                <form action={deleteProductAction}>
                  <input type="hidden" name="id" value={product.id} />
                  <DeleteButton />
                </form>
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
