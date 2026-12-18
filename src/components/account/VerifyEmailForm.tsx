"use client";

import Link from "next/link";
import { useRef, useState, type FormEvent } from "react";
import { CheckCircle2, MailQuestion } from "lucide-react";
import { callApi } from "./api";
import { TurnstileSlot } from "./TurnstileSlot";
import { BTN_PRIMARY, BTN_SECONDARY, Field, focusFirstError, LINK, Notice, PasswordField, SubmitButton } from "./ui";
import { isEmail } from "@/lib/customer-ui";

export function VerifyEmailForm({ token }: { token: string }) {
  const formRef = useRef<HTMLFormElement>(null);
  const resendFormRef = useRef<HTMLFormElement>(null);

  const [password, setPassword] = useState("");
  const [passwordError, setPasswordError] = useState<string | undefined>();
  const [topError, setTopError] = useState<string | null>(null);
  const [wrongPassword, setWrongPassword] = useState(false);
  const [rateLimited, setRateLimited] = useState(false);
  const [pending, setPending] = useState(false);
  const [status, setStatus] = useState<"form" | "verified" | "invalid">(token ? "form" : "invalid");

  const [resendEmail, setResendEmail] = useState("");
  const [resendFieldError, setResendFieldError] = useState<string | undefined>();
  const [resendPending, setResendPending] = useState(false);
  const [resendFeedback, setResendFeedback] = useState<{ tone: "success" | "error"; text: string } | null>(null);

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

  async function handleResend(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setResendFeedback(null);

    if (!isEmail(resendEmail)) {
      setResendFieldError("Informe um e-mail válido.");
      focusFirstError(resendFormRef.current, ["email"]);
      return;
    }

    setResendFieldError(undefined);
    setResendPending(true);
    const res = await callApi("/api/cliente/reenviar-verificacao", {
      method: "POST",
      body: { email: resendEmail.trim() },
    });
    setResendPending(false);

    if (res.ok) {
      setResendFeedback({
        tone: "success",
        text: "Se esse e-mail estiver cadastrado e ainda não confirmado, enviamos um novo link.",
      });
    } else {
      setResendFeedback({ tone: "error", text: res.error });
    }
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
      <div className="space-y-5">
        <div className="conta-card p-5 sm:p-6">
          <div className="flex items-start gap-3">
            <MailQuestion className="mt-0.5 h-6 w-6 shrink-0 text-cobalt-700" aria-hidden="true" />
            <div>
              <h2 className="font-display text-[1.15rem] font-bold tracking-[-0.025em] text-mk-ink">
                {token ? "Este link não vale mais." : "Precisa de um novo link de confirmação?"}
              </h2>
              <p className="mt-1 text-[14.5px] leading-6 text-mk-soft">
                Digite seu e-mail abaixo para enviarmos outro link de ativação.
              </p>
            </div>
          </div>
        </div>

        {resendFeedback ? <Notice tone={resendFeedback.tone}>{resendFeedback.text}</Notice> : null}

        <form ref={resendFormRef} onSubmit={handleResend} noValidate className="space-y-4">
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
            value={resendEmail}
            onChange={(e) => {
              setResendEmail(e.target.value);
              if (resendFieldError) setResendFieldError(undefined);
            }}
            error={resendFieldError}
          />
          <TurnstileSlot action="resend" />
          <SubmitButton pending={resendPending} className="w-full">
            Enviar um novo link
          </SubmitButton>
        </form>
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
