import { PageHeader } from "@/components/admin/PageHeader";
import { SettingsForm } from "@/components/admin/SettingsForm";
import { SuccessBanner } from "@/components/admin/FormParts";
import { readSettings } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function AdminSettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ salvo?: string }>;
}) {
  await requireAdmin();
  const { salvo } = await searchParams;
  return (
    <>
      <PageHeader
        title="Ajustes da loja"
        description="Nome, endereço, WhatsApp, horários e delivery. Tudo que aparece no site e na mensagem do pedido."
      />
      <div className="mt-4">
        <SuccessBanner message={salvo ? "Ajustes salvos. A loja já usa os novos dados." : undefined} />
      </div>
      <SettingsForm settings={readSettings()} />
    </>
  );
}
