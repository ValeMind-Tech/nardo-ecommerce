import { ShieldCheck, UserRound } from "lucide-react";
import { PageHeader } from "@/components/admin/PageHeader";
import { SuccessBanner } from "@/components/admin/FormParts";
import { ChangePasswordForm } from "@/components/admin/ChangePasswordForm";
import { requireAdmin } from "@/lib/auth";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Minha conta | Atacado Nardo e Vera",
  robots: { index: false, follow: false },
};

export default async function AdminAccountPage({
  searchParams,
}: {
  searchParams: Promise<{ salvo?: string }>;
}) {
  const user = await requireAdmin();
  const { salvo } = await searchParams;

  return (
    <>
      <PageHeader
        title="Minha conta"
        description="Seu acesso ao painel da loja. Troque a senha sempre que precisar."
      />

      <div className="mt-4">
        <SuccessBanner message={salvo ? "Senha atualizada. Use a nova senha no próximo acesso." : undefined} />
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        <section className="rounded-[18px] border border-mk-line bg-white p-5">
          <h2 className="flex items-center gap-2 font-display text-[17px] font-bold text-mk-ink">
            <ShieldCheck className="h-4 w-4 text-cobalt-700" aria-hidden="true" />
            Trocar senha
          </h2>
          <p className="text-[13px] leading-5 text-mk-soft">
            Confirme a senha atual e escolha uma nova. O acesso continua o mesmo; só a senha muda.
          </p>
          <ChangePasswordForm />
        </section>

        <aside className="flex flex-col gap-4">
          <section className="rounded-[18px] border border-mk-line bg-white p-5">
            <h2 className="font-display text-[17px] font-bold text-mk-ink">Seu usuário</h2>
            <div className="mt-3 flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-full bg-cobalt-100 text-cobalt-700">
                <UserRound className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="truncate text-[14px] font-semibold text-mk-ink">{user.name}</p>
                <p className="truncate text-[13px] text-mk-soft">@{user.username}</p>
              </div>
            </div>
            <p className="mt-3 rounded-[10px] bg-[#f7f9fe] px-3 py-2 text-[12px] leading-5 text-mk-soft">
              Administrador da loja. Esse usuário pode cadastrar produtos, pedidos, cupons e ajustes.
            </p>
          </section>

          <section className="rounded-[18px] border border-mk-line bg-white p-5">
            <h2 className="font-display text-[15px] font-bold text-mk-ink">Esqueceu a senha?</h2>
            <p className="mt-1 text-[12px] leading-5 text-mk-soft">
              A senha fica guardada com segurança no banco. Se precisar resetar, peça ao responsável pelo
              servidor para remover o usuário do banco e configurar de novo pelas variáveis{" "}
              <span className="font-mono text-[11px]">ADMIN_USERNAME</span> e{" "}
              <span className="font-mono text-[11px]">ADMIN_PASSWORD</span>.
            </p>
          </section>
        </aside>
      </div>
    </>
  );
}
