import type { Metadata } from "next";
import Link from "next/link";
import { AuthFrame } from "@/components/account/frames";
import { VerifyEmailForm } from "@/components/account/VerifyEmailForm";
import { LINK } from "@/components/account/ui";
import { requireCustomerArea } from "@/lib/customer-page";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Confirmar e-mail | Atacado Nardo e Vera",
};

export default async function VerificarEmailPage({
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
      title="Confirmar e-mail"
      intro={token ? "Para confirmar, digite a senha que você escolheu no cadastro." : undefined}
      footer={
        <>
          <Link href="/conta/entrar" className={LINK}>
            Voltar para entrar
          </Link>
        </>
      }
    >
      <VerifyEmailForm token={token} />
    </AuthFrame>
  );
}
