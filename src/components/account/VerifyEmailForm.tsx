"use client";

import Link from "next/link";
import { useRef, useState, type FormEvent } from "react";
import { CheckCircle2 } from "lucide-react";
import { callApi } from "./api";
import { TurnstileSlot } from "./TurnstileSlot";
import { BTN_PRIMARY, BTN_SECONDARY, focusFirstError, LINK, Notice, PasswordField, SubmitButton } from "./ui";

export function VerifyEmailForm({ token }: { token: string }) {
  const formRef = useRef<HTMLFormElement>(null);

  const [password, setPassword] = useState("");
  const [passwordError, setPasswordError] = useState<string | undefined>();
  const [topError, setTopError] = useState<string | null>(null);
  const [wrongPassword, setWrongPassword] = useState(false);
  const [rateLimited, setRateLimited] = useState(false);
  const [pending, setPending] = useState(false);
  const [status, setStatus] = useState<"form" | "verified" | "invalid">(token ? "form" : "invalid");

  async function handleConfirm(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setTopError(null);
    setWrongPassword(false);
    setRateLimited(false);

    if (!password) {
      setPasswordError("Digite a senha que você escolheu no cadastro.");
      focusFirstError(formRef.current, ["password"]);
      return;
    }

    setPasswordError(undefined);
    setPending(true);
    const res = await callApi("/api/cliente/verificar-email", {
      method: "POST",
      body: { token, password },
    });
    setPending(false);

    if (res.ok) {
      setStatus("verified");
      return;
    }

    if (res.status === 429) {
      setRateLimited(true);
      setTopError(res.error);
      return;
    }

    if (res.code === "wrong_password") {
      setWrongPassword(true);
      setTopError(res.error);
      focusFirstError(formRef.current, ["password"]);
      return;
    }

    if (res.status === 400) {
      setStatus("invalid");
      return;
    }

    setTopError(res.error);
  }

  if (status === "verified") {
    return (
      <div className="space-y-5">
        <div className="conta-card p-5 text-center sm:p-6">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#e9f6ef] text-mk-deal">
            <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 className="mt-4 font-display text-[1.3rem] font-bold tracking-[-0.03em] text-mk-ink">E-mail confirmado!</h2>
          <p className="mt-2 text-[15px] leading-6 text-mk-soft">Agora você já pode entrar na sua conta.</p>
        </div>

        <Link href="/conta/entrar" className={`${BTN_PRIMARY} w-full`}>
          Entrar na conta
        </Link>
      </div>
    );
  }

  if (status === "invalid") {
    return (
      <div className="space-y-4">
        <Notice tone="info">Este link expirou. Entre com seu e-mail e senha para receber um código de confirmação.</Notice>
        <Link href="/conta/entrar" className={BTN_PRIMARY}>Voltar para entrar</Link>
      </div>
    );
  }
  return (
    <form ref={formRef} onSubmit={handleConfirm} noValidate className="space-y-4">
      {topError ? (
        <Notice tone="error">
          <p>{topError}</p>
          {wrongPassword || rateLimited ? (
            <div className="mt-3">
              <Link href="/conta/esqueci-senha" className={`${BTN_SECONDARY} w-full`}>
                Ir para Esqueci minha senha
              </Link>
            </div>
          ) : null}
        </Notice>
      ) : null}

      <PasswordField
        name="password"
        label="Senha do cadastro"
        autoComplete="current-password"
        maxLength={128}
        required
        placeholder="Digite a senha que você escolheu"
        value={password}
        onChange={(e) => {
          setPassword(e.target.value);
          if (passwordError) setPasswordError(undefined);
        }}
        error={passwordError}
      />

      <div className="pt-1">
        <SubmitButton pending={pending} className="w-full">
          Confirmar e-mail
        </SubmitButton>
      </div>

      <p className="text-center text-[14px] text-mk-soft">
        <Link href="/conta/esqueci-senha" className={`inline-flex min-h-10 items-center ${LINK}`}>
          Não lembro a senha
        </Link>
      </p>
    </form>
  );
}
