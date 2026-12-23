import type { ReactNode } from "react";
import { requireCustomerArea } from "@/lib/customer-page";

export const dynamic = "force-dynamic";

/** Garante HTTP 404 real antes de qualquer streaming de loading.tsx quando a área do cliente está desligada. */
export default function ContaLayout({ children }: { children: ReactNode }) {
  requireCustomerArea();
  return children;
}
