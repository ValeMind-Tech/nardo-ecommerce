import { notFound } from "next/navigation";
import { PageHeader } from "@/components/admin/PageHeader";
import { ProductForm } from "@/components/admin/ProductForm";
import { findProductById, listCategories } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function EditProductPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const product = findProductById(id);
  if (!product) notFound();

  return (
    <>
      <PageHeader
        title={product.name}
        description={`${product.sku} · alterações aparecem na loja imediatamente após salvar.`}
      />
      <ProductForm product={product} categories={listCategories()} />
    </>
  );
}
