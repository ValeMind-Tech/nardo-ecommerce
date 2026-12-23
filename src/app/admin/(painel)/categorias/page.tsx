import Link from "next/link";
import { CornerDownRight, ExternalLink, LayoutGrid, Pencil, Plus } from "lucide-react";
import { PageHeader } from "@/components/admin/PageHeader";
import { CategoryForm } from "@/components/admin/CategoryForm";
import { CategoryIcon } from "@/components/home/CategoryIcon";
import { DeleteButton, SuccessBanner } from "@/components/admin/FormParts";
import { deleteCategoryAction } from "@/app/admin/actions";
import { listCategories, listProducts } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";

export const dynamic = "force-dynamic";

const actionLink =
  "inline-flex min-h-9 items-center gap-1.5 rounded-[10px] px-2.5 text-[13px] font-semibold transition-colors";

export default async function AdminCategoriesPage({
  searchParams,
}: {
  searchParams: Promise<{ editar?: string; salvo?: string; excluida?: string; erro?: string; nova?: string; pai?: string }>;
}) {
  await requireAdmin();
  const { editar, salvo, excluida, erro, nova, pai } = await searchParams;
  const categories = listCategories();
  const products = listProducts();
  const roots = categories.filter((category) => !category.parentSlug);
  const childrenOf = (slug: string) => categories.filter((category) => category.parentSlug === slug);
  const directCount = (slug: string) => products.filter((product) => product.categorySlug === slug).length;
  const totalCount = (slug: string) =>
    directCount(slug) + childrenOf(slug).reduce((sum, child) => sum + directCount(child.slug), 0);
  const editing = editar ? categories.find((category) => category.slug === editar) : undefined;
  const defaultParentSlug = pai && roots.some((root) => root.slug === pai) ? pai : undefined;
  const defaultParent = defaultParentSlug ? categories.find((category) => category.slug === defaultParentSlug) : undefined;
  const showForm = nova === "1" || Boolean(editing);
  const subCount = categories.length - roots.length;
  const usedSlugs = new Set(products.map((product) => product.categorySlug));
  const emptyCount = categories.filter((category) => !usedSlugs.has(category.slug)).length;

  const errorMessage =
    erro === "produtos"
      ? "Não é possível excluir: ainda existem produtos nesta categoria. Mova os produtos para outra categoria primeiro."
      : erro === "subcategorias"
        ? "Não é possível excluir: a categoria ainda tem subcategorias. Exclua ou mova as subcategorias primeiro."
        : undefined;
  const banner = salvo ? `Categoria “${salvo}” salva.` : excluida ? "Categoria excluída." : undefined;

  return (
    <>
      <PageHeader
        title="Categorias"
        description="Os departamentos e subcategorias que organizam o catálogo, o menu e os filtros da loja."
        action={
          !showForm ? (
            <Link
              href="/admin/categorias?nova=1"
              className="inline-flex min-h-11 items-center gap-2 rounded-[12px] bg-cobalt-700 px-4 text-[14px] font-semibold text-white transition-colors hover:bg-cobalt-800"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Nova categoria
            </Link>
          ) : undefined
        }
      />

      <div className="mt-4 space-y-2">
        {errorMessage ? (
          <p role="alert" className="rounded-[12px] bg-brick-50 px-3 py-2.5 text-[13px] font-medium text-brick-600">
            {errorMessage}
          </p>
        ) : (
          <SuccessBanner message={banner} />
        )}
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        {[
          { label: "Categorias principais", value: roots.length },
          { label: "Subcategorias", value: subCount },
          { label: "Categorias sem produtos", value: emptyCount },
        ].map((stat) => (
          <div key={stat.label} className="rounded-[14px] border border-mk-line bg-white px-4 py-3">
            <p className="tabular-nums font-display text-[22px] font-bold leading-none text-mk-ink">{stat.value}</p>
            <p className="mt-1 text-[12px] font-medium text-mk-soft">{stat.label}</p>
          </div>
        ))}
      </div>

      {showForm ? (
        <section className="mt-5 rounded-[18px] border border-mk-line bg-white p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-[18px] font-bold text-mk-ink">
                {editing
                  ? `Editar ${editing.name}`
                  : defaultParent
                    ? `Nova subcategoria de ${defaultParent.name}`
                    : "Nova categoria"}
              </h2>
              <p className="mt-0.5 text-[13px] text-mk-soft">
                Subcategorias ficam dentro da categoria pai e aparecem no menu, nos filtros e na home.
              </p>
            </div>
            <Link href="/admin/categorias" className="shrink-0 text-[13px] font-semibold text-mk-soft hover:text-mk-ink">
              Fechar
            </Link>
          </div>
          <CategoryForm
            key={editing?.slug ?? `nova-${defaultParentSlug ?? ""}`}
            category={editing}
            categories={categories}
            defaultParentSlug={defaultParentSlug}
          />
        </section>
      ) : null}

      {roots.length === 0 ? (
        <div className="mt-5 rounded-[18px] border border-dashed border-mk-line bg-white px-6 py-14 text-center">
          <LayoutGrid className="mx-auto h-8 w-8 text-mk-soft" aria-hidden="true" />
          <p className="mt-3 font-display text-[18px] font-bold text-mk-ink">Nenhuma categoria cadastrada</p>
          <p className="mt-1 text-[14px] text-mk-soft">Crie a primeira categoria para organizar os produtos da loja.</p>
        </div>
      ) : (
        <ul className="mt-5 flex flex-col gap-4">
          {roots.map((root) => {
            const children = childrenOf(root.slug);
            const total = totalCount(root.slug);
            const direct = directCount(root.slug);
            const rootBlocked = total > 0 || children.length > 0;
            const rootReason = children.length
              ? "Exclua ou mova as subcategorias antes de excluir esta categoria."
              : "Mova os produtos desta categoria antes de excluir.";

            return (
              <li key={root.slug} className="rounded-[18px] border border-mk-line bg-white p-4 sm:p-5">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[14px] bg-mk-action-tint text-cobalt-700">
                    <CategoryIcon icon={root.icon} className="h-6 w-6" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <h2 className="font-display text-[18px] font-bold leading-tight text-mk-ink">{root.name}</h2>
                      <span className="rounded-full bg-mk-action-tint px-2 py-0.5 text-[11px] font-semibold text-cobalt-700">
                        {total} {total === 1 ? "produto" : "produtos"}
                      </span>
                      {children.length > 0 ? (
                        <span className="rounded-full bg-[#f2f5fb] px-2 py-0.5 text-[11px] font-semibold text-mk-soft">
                          {children.length} {children.length === 1 ? "subcategoria" : "subcategorias"}
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] text-mk-soft">
                      <span className="font-mono">{root.slug}</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {direct} {direct === 1 ? "produto direto" : "produtos diretos"}
                      </span>
                      <span aria-hidden="true">·</span>
                      <Link
                        href={`/catalogo?categoria=${root.slug}`}
                        target="_blank"
                        className="inline-flex items-center gap-1 font-semibold text-cobalt-700 hover:underline"
                      >
                        Ver na loja <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      </Link>
                    </p>
                    <p className="mt-2 max-w-2xl text-[13px] leading-5 text-mk-soft">{root.description}</p>
                  </div>
                  <div className="flex shrink-0 flex-wrap items-center gap-1 sm:justify-end">
                    <Link href={`/admin/categorias?editar=${root.slug}`} className={`${actionLink} text-cobalt-700 hover:bg-cobalt-50`}>
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      Editar
                    </Link>
                    <Link
                      href={`/admin/categorias?nova=1&pai=${root.slug}`}
                      className={`${actionLink} text-cobalt-700 hover:bg-cobalt-50`}
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      Subcategoria
                    </Link>
                    <form action={deleteCategoryAction}>
                      <input type="hidden" name="slug" value={root.slug} />
                      <DeleteButton
                        label={rootBlocked ? "Excluir (bloqueado)" : "Excluir"}
                        disabled={rootBlocked}
                        title={rootBlocked ? rootReason : undefined}
                      />
                    </form>
                  </div>
                </div>

                {children.length > 0 ? (
                  <div className="mt-4 rounded-[14px] border border-mk-line bg-[#f7f9fe] p-2">
                    <p className="px-2 pb-1.5 pt-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-mk-soft">
                      Subcategorias
                    </p>
                    <ul className="flex flex-col gap-1">
                      {children.map((child) => {
                        const count = directCount(child.slug);
                        const blocked = count > 0;
                        return (
                          <li
                            key={child.slug}
                            className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-[10px] border border-mk-line/70 bg-white px-3 py-2"
                          >
                            <CornerDownRight className="h-4 w-4 shrink-0 text-mk-soft" aria-hidden="true" />
                            <CategoryIcon icon={child.icon} className="h-4 w-4 shrink-0 text-cobalt-700" />
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-[14px] font-semibold text-mk-ink">{child.name}</p>
                              <p className="text-[12px] text-mk-soft">
                                <span className="font-mono">{child.slug}</span> · {count} {count === 1 ? "produto" : "produtos"}
                              </p>
                            </div>
                            <div className="flex shrink-0 items-center gap-1">
                              <Link
                                href={`/admin/categorias?editar=${child.slug}`}
                                className={`${actionLink} min-h-8 text-cobalt-700 hover:bg-cobalt-50`}
                              >
                                <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                                Editar
                              </Link>
                              <form action={deleteCategoryAction}>
                                <input type="hidden" name="slug" value={child.slug} />
                                <DeleteButton
                                  label={blocked ? "Excluir (bloqueado)" : "Excluir"}
                                  disabled={blocked}
                                  title={blocked ? "Mova os produtos desta subcategoria antes de excluir." : undefined}
                                />
                              </form>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
