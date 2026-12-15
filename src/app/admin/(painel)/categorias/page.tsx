import Link from "next/link";
import { Pencil, Plus } from "lucide-react";
import { PageHeader } from "@/components/admin/PageHeader";
import { CategoryForm } from "@/components/admin/CategoryForm";
import { DeleteButton, SuccessBanner } from "@/components/admin/FormParts";
import { deleteCategoryAction } from "@/app/admin/actions";
import { listCategories, listProducts } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function AdminCategoriesPage({
  searchParams,
}: {
  searchParams: Promise<{ editar?: string; salvo?: string; excluida?: string; erro?: string; nova?: string }>;
}) {
  const { editar, salvo, excluida, erro, nova } = await searchParams;
  const categories = listCategories();
  const products = listProducts();
  const editing = editar ? categories.find((category) => category.slug === editar) : undefined;
  const count = (slug: string) => products.filter((product) => product.categorySlug === slug).length;
  const showForm = nova === "1" || Boolean(editing);
  const banner = salvo
    ? `Categoria “${salvo}” salva.`
    : excluida
      ? "Categoria excluída."
      : erro === "produtos"
        ? "Não é possível excluir: ainda existem produtos nesta categoria. Mova os produtos primeiro."
        : undefined;
  const bannerTone = erro === "produtos" ? "error" : "success";

  return (
    <>
      <PageHeader
        title="Categorias"
        description="Os departamentos que organizam o catálogo e os filtros da loja."
        action={
          !showForm ? (
            <Link
              href="/admin/categorias?nova=1"
              className="inline-flex min-h-11 items-center gap-2 rounded-[12px] bg-cobalt-700 px-4 text-[14px] font-semibold text-white transition-colors hover:bg-cobalt-800"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Nova categoria
            </Link>
          ) : null
        }
      />

      <div className="mt-4">
        {erro === "produtos" ? (
          <p className="rounded-[12px] bg-brick-50 px-3 py-2.5 text-[13px] font-medium text-brick-600">{banner}</p>
        ) : (
          <SuccessBanner message={banner} />
        )}
      </div>

      {showForm ? (
        <section className="mt-5 rounded-[18px] border border-mk-line bg-white p-5">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-[18px] font-bold text-mk-ink">{editing ? `Editar ${editing.name}` : "Nova categoria"}</h2>
            <Link href="/admin/categorias" className="text-[13px] font-semibold text-mk-soft hover:text-mk-ink">
              Fechar
            </Link>
          </div>
          <CategoryForm key={editing?.slug ?? "nova"} category={editing} />
        </section>
      ) : null}

      <ul className="mt-5 grid gap-3 sm:grid-cols-2">
        {categories.map((category) => (
          <li key={category.slug} className="flex flex-col rounded-[18px] border border-mk-line bg-white p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="font-display text-[17px] font-bold text-mk-ink">{category.name}</p>
                <p className="mt-0.5 text-[12px] font-medium text-mk-soft">
                  {category.slug} · {count(category.slug)} {count(category.slug) === 1 ? "produto" : "produtos"}
                </p>
              </div>
            </div>
            <p className="mt-2 line-clamp-2 text-[13px] leading-5 text-mk-soft">{category.description}</p>
            <div className="mt-auto flex items-center gap-1 pt-4">
              <Link
                href={`/admin/categorias?editar=${category.slug}`}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-[10px] px-2.5 text-[13px] font-semibold text-cobalt-700 hover:bg-cobalt-50"
              >
                <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                Editar
              </Link>
              <form action={deleteCategoryAction}>
                <input type="hidden" name="slug" value={category.slug} />
                <DeleteButton label={count(category.slug) > 0 ? "Excluir (bloqueado)" : "Excluir"} />
              </form>
            </div>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-[12px] text-mk-soft">
        {bannerTone === "error" ? "Categorias com produtos não podem ser excluídas para não quebrar o catálogo." : null}
      </p>
    </>
  );
}
