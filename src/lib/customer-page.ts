import "server-only";

import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { validateCustomerSession, type Customer } from "@/lib/customer-auth";
import { customerAreaEnabled } from "@/lib/customer-guard";
import { customerCookieName } from "@/lib/customer-http";
import { loginHref } from "@/lib/customer-ui";

/** Telas da área do cliente: com CUSTOMER_AREA_ENABLED desligada, a página não existe (404). */
export function requireCustomerArea(): void {
  if (!customerAreaEnabled()) notFound();
}

/** Cliente da sessão atual, lido do mesmo cookie e da mesma validação das rotas /api/cliente. */
export async function currentCustomer(): Promise<Customer | null> {
  const jar = await cookies();
  return validateCustomerSession(jar.get(customerCookieName())?.value);
}

/** Página que exige login: sem sessão, vai para Entrar e volta para `path` depois. */
export async function requireCustomer(path: string): Promise<Customer> {
  requireCustomerArea();
  const customer = await currentCustomer();
  if (!customer) redirect(loginHref(path));
  return customer;
}
