import { PageHeader } from "@/components/admin/PageHeader";
import { ProductForm } from "@/components/admin/ProductForm";
import { listCategories } from "@/lib/db";

export const dynamic = "force-dynamic";

export default function NewProductPage() {
  const categories = listCategories();
  return (
    <>
      <PageHeader
        title="Novo produto"
        description="Preencha os dados e envie a foto. O produto entra na loja assim que você salvar."
      />
      <ProductForm categories={categories} />
    </>
  );
}
