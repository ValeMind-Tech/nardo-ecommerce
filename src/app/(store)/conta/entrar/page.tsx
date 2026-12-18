import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthFrame } from "@/components/account/frames";
import { LoginForm } from "@/components/account/LoginForm";
import { LINK } from "@/components/account/ui";
import { currentCustomer, requireCustomerArea } from "@/lib/customer-page";
import { safeReturnPath } from "@/lib/customer-ui";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Entrar | Atacado Nardo e Vera",
};

function firstParam(value: string | string[] | undefined): string {
  return Array.isArray(value) ? (value[0] ?? "") : (value ?? "");
}

export default async function EntrarPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  requireCustomerArea();
  const query = await searchParams;
  const returnTo = safeReturnPath(firstParam(query.voltar), "/conta");
  if (await currentCustomer()) redirect(returnTo);

  const sessionExpired = firstParam(query.motivo) === "sessao";
  const signedOut = firstParam(query.saiu) === "1";

  return (
    <AuthFrame
      title="Entrar"
      intro="Acesse seus endereços salvos e o histórico de pedidos feitos por aqui."
      footer={
        <>
          Ainda não tem conta?{" "}
          <Link href="/conta/criar" className={LINK}>
            Criar conta
          </Link>
        </>
      }
    >
      <LoginForm returnTo={returnTo} sessionExpired={sessionExpired} signedOut={signedOut} />
    </AuthFrame>
  );
}
