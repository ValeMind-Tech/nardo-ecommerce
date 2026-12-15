import type { Metadata } from "next";
import { SavedList } from "@/components/shopper/SavedList";
import { getCatalog } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const { store } = getCatalog();
  return {
    title: `Lista de reposição | ${store.name}`,
    description: "Os produtos que você salvou para a próxima reposição, prontos para virar pedido.",
  };
}

export default function ListaPage() {
  return <SavedList />;
}
