import type { Metadata } from "next";
import { AddressesClient } from "@/components/account/AddressesClient";
import { AccountFrame } from "@/components/account/frames";
import { listAddresses, MAX_ADDRESSES } from "@/lib/customer-addresses";
import { requireCustomer } from "@/lib/customer-page";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Endereços | Atacado Nardo e Vera",
};

export default async function EnderecosPage() {
  const customer = await requireCustomer("/conta/enderecos");
  const addresses = listAddresses(customer.id);

  return (
    <AccountFrame
      active="enderecos"
      title="Endereços"
      intro="Cadastre seus locais de entrega ou retirada para agilizar seus próximos pedidos."
    >
      <AddressesClient initialAddresses={addresses} maxAddresses={MAX_ADDRESSES} />
    </AccountFrame>
  );
}
