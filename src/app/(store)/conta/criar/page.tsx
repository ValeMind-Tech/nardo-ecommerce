import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthFrame } from "@/components/account/frames";
import { SignupForm } from "@/components/account/SignupForm";
import { LINK } from "@/components/account/ui";
import { currentCustomer, requireCustomerArea } from "@/lib/customer-page";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Criar conta | Atacado Nardo e Vera",
};

export default async function CriarContaPage() {
  requireCustomerArea();
  if (await currentCustomer()) redirect("/conta");

  return (
    <AuthFrame
      title="Criar conta"
      intro="Guarde seus endereços e acompanhe os pedidos feitos por aqui."
      footer={
        <>
          Já tem uma conta?{" "}
          <Link href="/conta/entrar" className={LINK}>
            Entrar
          </Link>
        </>
      }
    >
      <SignupForm />
    </AuthFrame>
  );
}
