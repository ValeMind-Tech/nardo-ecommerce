import type { Metadata } from "next";
import Link from "next/link";
import { AuthFrame } from "@/components/account/frames";
import { ResetPasswordForm } from "@/components/account/ResetPasswordForm";
import { LINK } from "@/components/account/ui";
import { requireCustomerArea } from "@/lib/customer-page";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Criar nova senha | Atacado Nardo e Vera",
};

export default async function RedefinirSenhaPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  requireCustomerArea();
  const query = await searchParams;
  const raw = query.token;
  const token = (Array.isArray(raw) ? raw[0] : raw)?.trim() ?? "";

  return (
    <AuthFrame
      title="Criar nova senha"
      intro={token ? "Escolha uma nova senha para a sua conta." : undefined}
      footer={
        <>
          <Link href="/conta/entrar" className={LINK}>
            Voltar para entrar
          </Link>
        </>
      }
    >
      <ResetPasswordForm token={token} />
    </AuthFrame>
  );
}
