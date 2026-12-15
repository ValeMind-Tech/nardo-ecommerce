import { AdminShell } from "@/components/admin/AdminShell";
import { requireAdmin } from "@/lib/auth";
import { readSettings } from "@/lib/db";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Painel | Atacado Nardo e Vera",
  robots: { index: false, follow: false },
};

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  const { store } = readSettings();
  return <AdminShell storeName={store.shortName}>{children}</AdminShell>;
}
