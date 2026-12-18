"use client";

import Link from "next/link";
import { useRef, useState, type FormEvent } from "react";
import { MailCheck, RefreshCw } from "lucide-react";
import { callApi } from "./api";
import { TurnstileSlot } from "./TurnstileSlot";
import { BTN_PRIMARY, BTN_SECONDARY, Checkbox, Field, FieldError, focusFirstError, LINK, Notice, PasswordField, SubmitButton } from "./ui";
import { validateSignup, type FieldErrors } from "@/lib/customer-ui";

export function SignupForm() {
  const formRef = useRef<HTMLFormElement>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [acceptPrivacy, setAcceptPrivacy] = useState(false);

  const [fields, setFields] = useState<FieldErrors>({});
  const [topError, setTopError] = useState<string | null>(null);
  const [isRateLimited, setIsRateLimited] = useState(false);
  const [pending, setPending] = useState(false);
  const [submittedEmail, setSubmittedEmail] = useState<string | null>(null);

  const [resending, setResending] = useState(false);
  const [resendNotice, setResendNotice] = useState<{ tone: "success" | "error"; text: string } | null>(null);

  function clearField(key: string) {
    if (!fields[key]) return;
    setFields((prev) => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setTopError(null);
    setIsRateLimited(false);

    const localErrors = validateSignup({ name, email, phone, password, confirmPassword, acceptTerms, acceptPrivacy });
    if (Object.keys(localErrors).length > 0) {
      setFields(localErrors);
      const focusErrors =
        localErrors.acceptTerms && acceptTerms && !acceptPrivacy
          ? { ...localErrors, acceptTerms: "", acceptPrivacy: localErrors.acceptTerms }
          : localErrors;
      focusFirstError(
        formRef.current,
        ["name", "email", "phone", "password", "confirmPassword", "acceptTerms", "acceptPrivacy"],
        focusErrors,
      );
      return;
    }

    setFields({});
    setPending(true);
    const trimmedEmail = email.trim();
    const res = await callApi<{ message?: string }>("/api/cliente/cadastro", {
      method: "POST",
      body: {
        name: name.trim(),
        email: trimmedEmail,
        phone: phone.trim() || undefined,
        password,
        acceptTerms: true,
      },
    });
    setPending(false);

    if (res.ok) {
      setSubmittedEmail(trimmedEmail);
      return;
    }

    if (res.status === 429) {
      setIsRateLimited(true);
      setTopError(res.error);
      return;
    }

    if (Object.keys(res.fields).length > 0) {
      setFields(res.fields);
      focusFirstError(formRef.current, ["name", "email", "phone", "password", "confirmPassword", "acceptTerms"], res.fields);
    }
    setTopError(res.error);
  }

  async function handleResend() {
    if (!submittedEmail || resending) return;
    setResending(true);
    setResendNotice(null);
    const res = await callApi("/api/cliente/reenviar-verificacao", {
      method: "POST",
      body: { email: submittedEmail },
    });
    setResending(false);
    if (res.ok) {
      setResendNotice({
        tone: "success",
        text: "Se esse e-mail estiver cadastrado e ainda não confirmado, enviamos um novo link.",
      });
    } else {
      setResendNotice({ tone: "error", text: res.error });
    }
  }

  if (submittedEmail) {
    return (
      <div className="space-y-5">
        <div className="conta-card p-5 text-center sm:p-6">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#e9f6ef] text-mk-deal">
            <MailCheck className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 className="mt-4 font-display text-[1.3rem] font-bold tracking-[-0.03em] text-mk-ink">Quase lá! Verifique seu e-mail</h2>
          <p className="mt-2 text-[15px] leading-6 text-mk-soft">
            Enviamos uma mensagem para <strong className="break-all font-semibold text-mk-ink">{submittedEmail}</strong>. Abra o link para ativar sua conta. Se não encontrar, olhe a caixa de spam.
          </p>
        </div>

        {resendNotice ? <Notice tone={resendNotice.tone}>{resendNotice.text}</Notice> : null}

        <div className="flex flex-col gap-2.5">
          <button type="button" onClick={handleResend} disabled={resending} className={`${BTN_SECONDARY} w-full`}>
            <RefreshCw className={`h-4 w-4 ${resending ? "animate-spin motion-reduce:animate-none" : ""}`} aria-hidden="true" />
            {resending ? "Enviando..." : "Reenviar link de confirmação"}
          </button>
          <Link href="/conta/entrar" className={`${BTN_PRIMARY} w-full`}>
            Ir para entrar
          </Link>
        </div>
      </div>
    );
  }

  return (
    <form ref={formRef} onSubmit={handleSubmit} noValidate className="space-y-4">
      {topError ? (
        <Notice tone="error">
          <p>{topError}</p>
          {isRateLimited ? (
            <p className="mt-1">
              Já tem conta?{" "}
              <Link href="/conta/esqueci-senha" className="font-semibold underline underline-offset-4">
                Use Esqueci minha senha
              </Link>
              .
            </p>
          ) : null}
        </Notice>
      ) : null}

      <Field
        name="name"
        label="Nome completo"
        type="text"
        autoComplete="name"
        maxLength={80}
        required
        placeholder="Ex.: Maria Aparecida Silva"
        value={name}
        onChange={(e) => {
          setName(e.target.value);
          clearField("name");
        }}
        error={fields.name}
      />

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
          clearField("email");
        }}
        error={fields.email}
      />

      <Field
        name="phone"
        label="WhatsApp"
        optional
        type="tel"
        inputMode="tel"
        autoComplete="tel"
        maxLength={30}
        placeholder="(12) 99999-0000"
        value={phone}
        onChange={(e) => {
          setPhone(e.target.value);
          clearField("phone");
        }}
        error={fields.phone}
      />

      <PasswordField
        name="password"
        label="Senha"
        autoComplete="new-password"
        maxLength={128}
        required
        placeholder="Crie uma senha"
        value={password}
        onChange={(e) => {
          setPassword(e.target.value);
          clearField("password");
          clearField("confirmPassword");
        }}
        error={fields.password}
        strength={{ email, name }}
      />

      <PasswordField
        name="confirmPassword"
        label="Confirmar senha"
        autoComplete="new-password"
        maxLength={128}
        required
        placeholder="Digite a senha novamente"
        value={confirmPassword}
        onChange={(e) => {
          setConfirmPassword(e.target.value);
          clearField("confirmPassword");
        }}
        error={fields.confirmPassword}
      />

      <div className="space-y-1 pt-1">
        <Checkbox
          name="acceptTerms"
          checked={acceptTerms}
          onChange={(checked) => {
            setAcceptTerms(checked);
            clearField("acceptTerms");
          }}
          error={Boolean(fields.acceptTerms)}
          describedById={fields.acceptTerms ? "cadastro-aceite-erro" : undefined}
        >
          Li e aceito os{" "}
          <Link href="/termos" target="_blank" rel="noreferrer" className={LINK}>
            Termos de Uso
          </Link>
        </Checkbox>

        <Checkbox
          name="acceptPrivacy"
          checked={acceptPrivacy}
          onChange={(checked) => {
            setAcceptPrivacy(checked);
            clearField("acceptTerms");
          }}
          error={Boolean(fields.acceptTerms)}
          describedById={fields.acceptTerms ? "cadastro-aceite-erro" : undefined}
        >
          Li e aceito a{" "}
          <Link href="/privacidade" target="_blank" rel="noreferrer" className={LINK}>
            Política de Privacidade
          </Link>
        </Checkbox>

        <FieldError id="cadastro-aceite-erro">{fields.acceptTerms}</FieldError>
      </div>

      <TurnstileSlot action="signup" />

      <div className="pt-2">
        <SubmitButton pending={pending} className="w-full">
          Criar conta
        </SubmitButton>
      </div>
    </form>
  );
}
