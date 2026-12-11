import type { Metadata } from "next";
import { SavedList } from "@/components/shopper/SavedList";
import { STORE } from "@/data/store";

export const metadata: Metadata = {
  title: `Lista de reposição | ${STORE.name}`,
  description: "Os produtos que você salvou para a próxima reposição, prontos para virar pedido.",
};

export default function ListaPage() {
  return <SavedList />;
}
