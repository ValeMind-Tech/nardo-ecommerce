"use client";

import Link from "next/link";
import { useRef, useState, type FormEvent } from "react";
import { CheckCircle2, Link2Off } from "lucide-react";
import { callApi } from "./api";
import { BTN_PRIMARY, focusFirstError, Notice, PasswordField, SubmitButton } from "./ui";
import { validateNewPassword, type FieldErrors } from "@/lib/customer-ui";

export function ResetPasswordForm({ token }: { token: string }) {
  const formRef = useRef<HTMLFormElement>(null);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [fields, setFields] = useState<FieldErrors>({});
  const [topError, setTopError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [status, setStatus] = useState<"form" | "done" | "invalid">(token ? "form" : "invalid");

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setTopError(null);

    const passwordErr = validateNewPassword(password);
    const confirmErr = passwordErr ? null : validateNewPassword(password, confirm);
    if (passwordErr || confirmErr) {
      const next: FieldErrors = {};
      if (passwordErr) next.password = passwordErr;
      if (confirmErr) next.confirm = confirmErr;
      setFields(next);
      focusFirstError(formRef.current, ["password", "confirm"], next);
      return;
    }

    setFields({});
    setPending(true);
    const res = await callApi("/api/cliente/redefinir-senha", {
      method: "POST",
      body: { token, password },
    });
    setPending(false);

    if (res.ok) {
      setStatus("done");
      return;
    }

    if (res.status === 400 && /link|inválido|expirado/i.test(res.error)) {
      setStatus("invalid");
      return;
    }

    setTopError(res.error);
  }

  if (status === "done") {
    return (
      <div className="space-y-5">
        <div className="conta-card p-5 text-center sm:p-6">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#e9f6ef] text-mk-deal">
            <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 className="mt-4 font-display text-[1.3rem] font-bold tracking-[-0.03em] text-mk-ink">Senha alterada</h2>
          <p className="mt-2 text-[15px] leading-6 text-mk-soft">
            Por segurança, você foi desconectado de todos os aparelhos. Entre com a nova senha.
          </p>
        </div>
        <Link href="/conta/entrar" className={`${BTN_PRIMARY} w-full`}>
          Entrar com a nova senha
        </Link>
      </div>
    );
  }

  if (status === "invalid") {
    return (
      <div className="space-y-5">
        <div className="conta-card p-5 text-center sm:p-6">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-brick-50 text-brick-600">
            <Link2Off className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 className="mt-4 font-display text-[1.3rem] font-bold tracking-[-0.03em] text-mk-ink">Este link não vale mais.</h2>
          <p className="mt-2 text-[15px] leading-6 text-mk-soft">
            Os links para criar nova senha valem por 30 minutos e funcionam uma única vez. Peça um novo.
          </p>
        </div>
        <Link href="/conta/esqueci-senha" className={`${BTN_PRIMARY} w-full`}>
          Pedir um novo link
        </Link>
      </div>
    );
  }

  return (
    <form ref={formRef} onSubmit={handleSubmit} noValidate className="space-y-4">
      {topError ? <Notice tone="error">{topError}</Notice> : null}

      <PasswordField
        name="password"
        label="Nova senha"
        autoComplete="new-password"
        maxLength={128}
        required
        placeholder="Crie uma nova senha"
        value={password}
        onChange={(e) => {
          setPassword(e.target.value);
          if (fields.password) setFields((prev) => ({ ...prev, password: "" }));
        }}
        error={fields.password || undefined}
        strength={{}}
      />

      <PasswordField
        name="confirm"
        label="Repita a nova senha"
        autoComplete="new-password"
        maxLength={128}
        required
        placeholder="Digite a nova senha novamente"
        value={confirm}
        onChange={(e) => {
          setConfirm(e.target.value);
          if (fields.confirm) setFields((prev) => ({ ...prev, confirm: "" }));
        }}
        error={fields.confirm || undefined}
      />

      <div className="pt-1">
        <SubmitButton pending={pending} className="w-full">
          Salvar nova senha
        </SubmitButton>
      </div>
    </form>
  );
}
