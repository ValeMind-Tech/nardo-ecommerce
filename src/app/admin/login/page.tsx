import { redirect } from "next/navigation";
import { LoginForm } from "@/components/admin/LoginForm";
import { adminConfigured, isAdmin } from "@/lib/auth";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Entrar no painel | Atacado Nardo e Vera",
  robots: { index: false, follow: false },
};

export default async function AdminLoginPage() {
  if (await isAdmin()) redirect("/admin");
  const configured = adminConfigured();

  return (
    <main className="relative grid min-h-screen place-items-center overflow-hidden bg-[#edf3ff] px-5 py-10">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_70%_70%_at_85%_10%,#c8d8ff,transparent_70%),radial-gradient(ellipse_60%_60%_at_5%_95%,#d9d0ff,transparent_75%)]" />
      <div className="relative w-full max-w-[380px] rounded-[26px] border border-white/70 bg-white/85 p-7 shadow-[0_24px_70px_rgb(16_38_82/0.16)] backdrop-blur-xl">
        <div className="flex items-center gap-3">
          <span className="flex h-12 w-12 items-center justify-center rounded-[15px] bg-cobalt-700 font-display text-xl font-extrabold text-white">
            NV
          </span>
          <div>
            <p className="font-display text-[19px] font-bold leading-tight text-mk-ink">Atacado Nardo e Vera</p>
            <p className="text-[12px] font-medium text-mk-soft">Painel da loja</p>
          </div>
        </div>

        <h1 className="mt-7 font-display text-[28px] font-bold leading-[1.1] tracking-tight text-mk-ink">Bem-vindo de volta.</h1>
        <p className="mt-1 text-[14px] leading-5 text-mk-soft">Entre com seu usuário e senha para cadastrar produtos, campanhas e cupons da loja.</p>

        {configured ? (
          <LoginForm />
        ) : (
          <div className="mt-6 rounded-[14px] bg-brick-50 px-4 py-3 text-[13px] leading-5 text-brick-600">
            O painel ainda não está configurado. Defina <strong>ADMIN_USERNAME</strong>, <strong>ADMIN_PASSWORD</strong> e{" "}
            <strong>ADMIN_SECRET</strong> nas variáveis de ambiente do servidor e recarregue esta página.
          </div>
        )}

        <p className="mt-5 text-center text-[12px] text-mk-soft">Acesso restrito à equipe da loja.</p>
      </div>
    </main>
  );
}
