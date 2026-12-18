"use client";

import { useState } from "react";
import { LoaderCircle, LogOut } from "lucide-react";
import { callApi } from "./api";
import { useCustomer } from "./CustomerProvider";

export function LogoutButton({
  className = "",
  label = "Sair",
  onError,
}: {
  className?: string;
  label?: string;
  onError?: (message: string) => void;
}) {
  const [pending, setPending] = useState(false);
  const { setCustomer } = useCustomer();

  async function handleLogout() {
    if (pending) return;
    setPending(true);
    const res = await callApi("/api/cliente/sair", { method: "POST", body: {} });
    if (!res.ok && res.status !== 401) {
      setPending(false);
      onError?.(res.error);
      return;
    }
    setCustomer(null);
    window.location.assign("/conta/entrar?saiu=1");
  }

  return (
    <button
      type="button"
      onClick={handleLogout}
      disabled={pending}
      aria-disabled={pending}
      className={className}
    >
      {pending ? (
        <LoaderCircle className="h-[18px] w-[18px] shrink-0 animate-spin motion-reduce:animate-none" aria-hidden="true" />
      ) : (
        <LogOut className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
      )}
      {pending ? "Saindo..." : label}
    </button>
  );
}
