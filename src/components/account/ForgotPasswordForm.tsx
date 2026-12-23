"use client";

import Link from "next/link";
import { useRef, useState, type FormEvent } from "react";
import { MailCheck } from "lucide-react";
import { callApi } from "./api";
import { TurnstileSlot } from "./TurnstileSlot";
import { BTN_PRIMARY, Field, focusFirstError, Notice, SubmitButton } from "./ui";
import { isEmail } from "@/lib/customer-ui";

export function ForgotPasswordForm() {
  const formRef = useRef<HTMLFormElement>(null);
  const [email, setEmail] = useState("");
  const [fieldError, setFieldError] = useState<string | undefined>();
  const [topError, setTopError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [sent, setSent] = useState(false);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setTopError(null);

    if (!isEmail(email)) {
      setFieldError("Informe um e-mail válido.");
      focusFirstError(formRef.current, ["email"]);
      return;
    }

    setFieldError(undefined);
    setPending(true);
    const res = await callApi("/api/cliente/esqueci-senha", {
      method: "POST",
      body: { email: email.trim() },
    });
    setPending(false);

    if (res.ok) {
      setSent(true);
      return;
    }

    setTopError(res.error);
  }

  if (sent) {
    return (
      <div className="space-y-5">
        <div className="conta-card p-5 text-center sm:p-6">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#e9f6ef] text-mk-deal">
            <MailCheck className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 className="mt-4 font-display text-[1.3rem] font-bold tracking-[-0.03em] text-mk-ink">Pronto! Confira seu e-mail</h2>
          <p className="mt-2 text-[15px] leading-6 text-mk-soft">
            Se esse e-mail estiver cadastrado, você receberá o link em alguns minutos. O link vale por 30 minutos.
          </p>
        </div>

        <Link href="/conta/entrar" className={`${BTN_PRIMARY} w-full`}>
          Voltar para entrar
        </Link>
      </div>
    );
  }

  return (
    <form ref={formRef} onSubmit={handleSubmit} noValidate className="space-y-4">
      {topError ? <Notice tone="error">{topError}</Notice> : null}

      <Field
        name="email"
        label="E-mail da conta"
        type="email"
        inputMode="email"
        autoComplete="email"
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        maxLength={254}
        required
        placeholder="voce@exemplo.com.br"
        value={email}
        onChange={(e) => {
          setEmail(e.target.value);
          if (fieldError) setFieldError(undefined);
        }}
        error={fieldError}
      />

      <TurnstileSlot action="forgot-password" />

      <div className="pt-1">
        <SubmitButton pending={pending} className="w-full">
          Enviar link para nova senha
        </SubmitButton>
      </div>
    </form>
  );
}
