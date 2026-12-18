import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthFrame } from "@/components/account/frames";
import { ForgotPasswordForm } from "@/components/account/ForgotPasswordForm";
import { LINK } from "@/components/account/ui";
import { currentCustomer, requireCustomerArea } from "@/lib/customer-page";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Esqueci minha senha | Atacado Nardo e Vera",
};

export default async function EsqueciSenhaPage() {
  requireCustomerArea();
  if (await currentCustomer()) redirect("/conta");

  return (
    <AuthFrame
      title="Esqueci minha senha"
      intro="Digite o e-mail da sua conta. Se ele estiver cadastrado, enviaremos um link para criar uma nova senha."
      footer={
        <>
          Lembrou a senha?{" "}
          <Link href="/conta/entrar" className={LINK}>
            Voltar para entrar
          </Link>
        </>
      }
    >
      <ForgotPasswordForm />
    </AuthFrame>
  );
}
