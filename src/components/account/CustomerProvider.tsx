"use client";

import { createContext, useCallback, useContext, useState, type ReactNode } from "react";
import { callApi } from "./api";

export interface ClientCustomer {
  id: string;
  email: string;
  name: string;
  phone: string | null;
  emailVerified: boolean;
}

interface CustomerContextValue {
  enabled: boolean;
  customer: ClientCustomer | null;
  setCustomer: (customer: ClientCustomer | null) => void;
  refresh: () => Promise<void>;
}

const CustomerContext = createContext<CustomerContextValue>({
  enabled: false,
  customer: null,
  setCustomer: () => {},
  refresh: async () => {},
});

export function CustomerProvider({
  enabled,
  initialCustomer,
  children,
}: {
  enabled: boolean;
  initialCustomer: ClientCustomer | null;
  children: ReactNode;
}) {
  const [customer, setCustomer] = useState<ClientCustomer | null>(enabled ? initialCustomer : null);

  const refresh = useCallback(async () => {
    if (!enabled) return;
    const res = await callApi<{ customer: ClientCustomer | null }>("/api/cliente/sessao", { method: "GET" });
    if (res.ok) setCustomer(res.data.customer ?? null);
  }, [enabled]);

  return (
    <CustomerContext.Provider value={{ enabled, customer, setCustomer, refresh }}>
      {children}
    </CustomerContext.Provider>
  );
}

export function useCustomer() {
  return useContext(CustomerContext);
}
