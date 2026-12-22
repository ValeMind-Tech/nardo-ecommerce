"use client";

import Link from "next/link";
import { useRef, useState, type FormEvent } from "react";
import { callApi } from "./api";
import { useCustomer, type ClientCustomer } from "./CustomerProvider";
import { TurnstileSlot } from "./TurnstileSlot";
import { Checkbox, Field, focusFirstError, LINK, Notice, PasswordField, SubmitButton } from "./ui";
import { isEmail, MESSAGES, safeReturnPath, type FieldErrors } from "@/lib/customer-ui";

export function LoginForm({
  returnTo,
  sessionExpired = false,
  signedOut = false,
}: {
  returnTo?: string;
  sessionExpired?: boolean;
  signedOut?: boolean;
}) {
  const formRef = useRef<HTMLFormElement>(null);
  const { setCustomer } = useCustomer();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(false);

  const [fields, setFields] = useState<FieldErrors>({});
  const [topError, setTopError] = useState<string | null>(null);
  const [errorCode, setErrorCode] = useState<"unverified" | "rate-limit" | null>(null);
  const [pending, setPending] = useState(false);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setTopError(null);
    setErrorCode(null);

    const localErrors: FieldErrors = {};
    if (!isEmail(email)) localErrors.email = "Informe um e-mail válido.";
    if (!password) localErrors.password = "Informe sua senha.";
    if (Object.keys(localErrors).length > 0) {
      setFields(localErrors);
      focusFirstError(formRef.current, ["email", "password"], localErrors);
      return;
    }

    setFields({});
    setPending(true);
    const res = await callApi<{ customer: ClientCustomer }>("/api/cliente/entrar", {
      method: "POST",
      body: { email: email.trim(), password, remember },
    });

    if (res.ok) {
      setCustomer(res.data.customer);
      window.location.assign(safeReturnPath(returnTo, "/conta"));
      return;
    }

    setPending(false);

    if (res.status === 429) {
      setErrorCode("rate-limit");
      setTopError(res.error);
      return;
    }

    if (res.status === 403 && res.code === "unverified") {
      setErrorCode("unverified");
      setTopError(MESSAGES.unverified);
      return;
    }

    setTopError(res.status === 401 ? MESSAGES.loginWrong : res.error);
  }

  return (
    <form ref={formRef} onSubmit={handleSubmit} noValidate className="space-y-4">
      {sessionExpired && !topError ? <Notice tone="info">{MESSAGES.sessionEnded}</Notice> : null}
      {signedOut && !topError && !sessionExpired ? <Notice tone="success">{MESSAGES.signedOut}</Notice> : null}

      {topError ? (
        <Notice tone={errorCode === "unverified" ? "info" : "error"}>
          <p>{topError}</p>
          {errorCode === "unverified" ? (
            <p className="mt-1">
              Confira a caixa de entrada e o spam. Para digitar ou reenviar o código,{" "}
              <Link href="/conta/verificar-email" className="font-semibold underline underline-offset-4">
                peça um novo aqui
              </Link>
              .
            </p>
          ) : null}
          {errorCode === "rate-limit" ? (
            <p className="mt-1">
              Não lembra da senha ou precisa entrar agora?{" "}
              <Link href="/conta/esqueci-senha" className="font-semibold underline underline-offset-4">
                Use Esqueci minha senha
              </Link>
              .
            </p>
          ) : null}
        </Notice>
      ) : null}

      <Field
        name="email"
        label="E-mail"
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
          if (fields.email) setFields((prev) => ({ ...prev, email: "" }));
        }}
        error={fields.email || undefined}
      />

      <div>
        <PasswordField
          name="password"
          label="Senha"
          autoComplete="current-password"
          maxLength={128}
          required
          placeholder="Sua senha"
          value={password}
          onChange={(e) => {
            setPassword(e.target.value);
            if (fields.password) setFields((prev) => ({ ...prev, password: "" }));
          }}
          error={fields.password || undefined}
        />
        <div className="mt-1.5 flex justify-end">
          <Link href="/conta/esqueci-senha" className={`inline-flex min-h-9 items-center text-[14px] ${LINK}`}>
            Esqueci minha senha
          </Link>
        </div>
      </div>

      <Checkbox name="remember" checked={remember} onChange={setRemember}>
        <span className="block font-medium text-mk-ink">Manter conectado neste aparelho</span>
        <span className="block text-[13px] leading-5 text-mk-soft">Use só no seu aparelho.</span>
      </Checkbox>

      <TurnstileSlot action="login" />

      <div className="pt-1">
        <SubmitButton pending={pending} className="w-full">
          Entrar
        </SubmitButton>
      </div>
    </form>
  );
}
