import { PageHeader } from "@/components/admin/PageHeader";
import { AppearanceForm } from "@/components/admin/AppearanceForm";
import { SuccessBanner } from "@/components/admin/FormParts";
import { readAppearance } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function AdminAppearancePage({
  searchParams,
}: {
  searchParams: Promise<{ salvo?: string }>;
}) {
  await requireAdmin();
  const { salvo } = await searchParams;
  const { background } = readAppearance();
  return (
    <>
      <PageHeader
        title="Aparência do site"
        description="Escolha a cor do plano de fundo do site. A mudança vale para todas as páginas da loja."
      />
      <div className="mt-4">
        <SuccessBanner message={salvo ? "Aparência salva. A loja já está usando o novo fundo." : undefined} />
      </div>
      <AppearanceForm background={background} />
    </>
  );
}
