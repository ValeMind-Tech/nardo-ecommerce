"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { callApi } from "./api";
import { BTN_PRIMARY, BTN_SECONDARY, Field, Notice, SubmitButton } from "./ui";

export function SignupCodeForm() {
  const [code, setCode] = useState("");
  const [pending, setPending] = useState<"confirm" | "resend" | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const [notice, setNotice] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [retryAt, setRetryAt] = useState(0);

  async function confirm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setNotice(null);
    setPending("confirm");
    const result = await callApi("/api/cliente/verificar-email", { body: { code } });
    setPending(null);
    if (result.ok) {
      setCode("");
      setConfirmed(true);
    } else {
      setNotice({ tone: "error", text: result.error });
    }
  }

  async function resend() {
    if (pending) return;
    if (retryAt > Date.now()) {
      setNotice({ tone: "error", text: "Aguarde um minuto entre os pedidos de reenvio." });
      return;
    }
    setPending("resend");
    const result = await callApi("/api/cliente/reenviar-verificacao");
    setPending(null);
    if (result.ok) {
      setCode("");
      setRetryAt(Date.now() + 60_000);
      setNotice({ tone: "success", text: "Pedido de reenvio recebido. Confira seu e-mail e aguarde pelo menos um minuto entre pedidos." });
    } else {
      setNotice({ tone: "error", text: result.error });
    }
  }

  if (confirmed) return (
    <div className="space-y-4">
      <Notice tone="success">E-mail confirmado. Sua conta já está pronta.</Notice>
      <Link href="/conta/entrar" className={BTN_PRIMARY}>Entrar na conta</Link>
    </div>
  );

  return (
    <form onSubmit={confirm} className="space-y-4">
      {notice ? <Notice tone={notice.tone}>{notice.text}</Notice> : null}
      <Field
        name="code"
        label="Código de confirmação"
        type="text"
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="[0-9]{6}"
        maxLength={6}
        required
        value={code}
        onChange={(event) => setCode(event.target.value.replace(/\D/g, ""))}
      />
      <SubmitButton pending={pending === "confirm"} disabled={pending !== null} className="w-full">Confirmar e-mail</SubmitButton>
      <button type="button" onClick={resend} disabled={pending !== null} className={BTN_SECONDARY}>
        {pending === "resend" ? "Enviando…" : "Reenviar código"}
      </button>
      <p className="text-sm text-mk-soft">Confira o spam. Se o cadastro foi iniciado em outro navegador ou há mais de 30 minutos, entre com seu e-mail e senha para pedir um novo código.</p>
    </form>
  );
}
