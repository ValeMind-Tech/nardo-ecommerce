import type { Metadata } from "next";
import { AccountProfileClient } from "@/components/account/AccountProfileClient";
import { AccountFrame } from "@/components/account/frames";
import { customerProfile } from "@/lib/customer-auth";
import { requireCustomer } from "@/lib/customer-page";
import { firstName } from "@/lib/customer-ui";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Minha conta | Atacado Nardo e Vera",
};

export default async function MinhaContaPage() {
  const customer = await requireCustomer("/conta");
  const profile = customerProfile(customer.id);
  const data = profile ?? {
    id: customer.id,
    email: customer.email,
    name: customer.name,
    phone: customer.phone,
    emailVerified: customer.emailVerified,
    createdAt: Date.now(),
  };

  return (
    <AccountFrame
      active="perfil"
      title={`Olá, ${firstName(data.name) || "cliente"}`}
      intro="Veja seus dados cadastrados, troque sua senha e controle os aparelhos conectados."
    >
      <AccountProfileClient profile={data} />
    </AccountFrame>
  );
}
