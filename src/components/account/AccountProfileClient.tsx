"use client";

import Link from "next/link";
import { useRef, useState, type FormEvent } from "react";
import { BadgeCheck, LoaderCircle, MonitorSmartphone } from "lucide-react";
import { callApi, goToLogin } from "./api";
import { Panel } from "./frames";
import { LogoutButton } from "./LogoutButton";
import { BTN_SECONDARY, focusFirstError, Notice, PasswordField, SubmitButton } from "./ui";
import { formatMonthYear, formatPhone, validateNewPassword, type FieldErrors } from "@/lib/customer-ui";

export interface AccountProfileData {
  id: string;
  email: string;
  name: string;
  phone: string | null;
  emailVerified: boolean;
  createdAt: number;
}

export function AccountProfileClient({ profile }: { profile: AccountProfileData }) {
  const passwordFormRef = useRef<HTMLFormElement>(null);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [pwFields, setPwFields] = useState<FieldErrors>({});
  const [pwNotice, setPwNotice] = useState<{ tone: "success" | "error"; text: string; rateLimited?: boolean } | null>(null);
  const [pwPending, setPwPending] = useState(false);

  const [revokePending, setRevokePending] = useState(false);
  const [sessionNotice, setSessionNotice] = useState<{ tone: "success" | "error" | "info"; text: string } | null>(null);

  async function handlePasswordSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPwNotice(null);

    const errors: FieldErrors = {};
    if (!currentPassword) errors.currentPassword = "Informe sua senha atual.";
    const newErr = validateNewPassword(newPassword);
    if (newErr) errors.newPassword = newErr;
    else {
      const confErr = validateNewPassword(newPassword, confirmPassword);
      if (confErr) errors.confirmPassword = confErr;
    }

    if (Object.keys(errors).length > 0) {
      setPwFields(errors);
      focusFirstError(passwordFormRef.current, ["currentPassword", "newPassword", "confirmPassword"], errors);
      return;
    }

    setPwFields({});
    setPwPending(true);
    const res = await callApi<{ message?: string }>("/api/cliente/trocar-senha", {
      method: "POST",
      body: { currentPassword, newPassword },
    });
    setPwPending(false);

    if (res.ok) {
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setPwNotice({
        tone: "success",
        text: "Senha alterada. Os outros aparelhos foram desconectados.",
      });
      return;
    }

    if (res.status === 401) {
      goToLogin();
      return;
    }

    setPwNotice({ tone: "error", text: res.error, rateLimited: res.status === 429 });
  }

  async function handleRevokeOthers() {
    if (revokePending) return;
    setRevokePending(true);
    setSessionNotice(null);
    const res = await callApi<{ revoked?: number }>("/api/cliente/revogar-outras", {
      method: "POST",
      body: {},
    });
    setRevokePending(false);

    if (res.ok) {
      const count = typeof res.data.revoked === "number" ? res.data.revoked : 0;
      setSessionNotice({
        tone: count > 0 ? "success" : "info",
        text: count > 0 ? "Pronto. Você continua conectado só neste aparelho." : "Não havia outros aparelhos conectados.",
      });
      return;
    }

    if (res.status === 401) {
      goToLogin();
      return;
    }

    setSessionNotice({ tone: "error", text: res.error });
  }

  const memberSince = formatMonthYear(profile.createdAt);

  return (
    <div className="space-y-5">
      <Panel title="Seus dados" headingId="perfil-dados">
        <dl className="mt-4 grid gap-4 sm:grid-cols-2">
          <div className="conta-card px-4 py-3.5">
            <dt className="text-[13px] font-medium text-mk-soft">Nome</dt>
            <dd className="mt-1 text-[15.5px] font-semibold text-mk-ink">{profile.name}</dd>
          </div>
          <div className="conta-card px-4 py-3.5">
            <dt className="text-[13px] font-medium text-mk-soft">E-mail</dt>
            <dd className="mt-1 flex flex-wrap items-center gap-2 text-[15.5px] font-semibold text-mk-ink">
              <span className="break-all">{profile.email}</span>
              {profile.emailVerified ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#e9f6ef] px-2.5 py-0.5 text-[12px] font-semibold text-mk-deal">
                  <BadgeCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  Confirmado
                </span>
              ) : null}
            </dd>
          </div>
          <div className="conta-card px-4 py-3.5">
            <dt className="text-[13px] font-medium text-mk-soft">WhatsApp</dt>
            <dd className="tabular-nums mt-1 text-[15.5px] font-semibold text-mk-ink">
              {profile.phone ? formatPhone(profile.phone) : "Não informado"}
            </dd>
          </div>
          <div className="conta-card px-4 py-3.5">
            <dt className="text-[13px] font-medium text-mk-soft">Cadastro</dt>
            <dd className="mt-1 text-[15.5px] font-semibold text-mk-ink">
              {memberSince ? `Cliente desde ${memberSince}` : "Conta ativa"}
            </dd>
          </div>
        </dl>
        <p className="mt-4 text-[13.5px] leading-5 text-mk-soft">
          Nesta fase os dados do perfil são apenas para consulta. Em breve você poderá editar nome e WhatsApp por aqui.
        </p>
      </Panel>

      <Panel title="Trocar senha" headingId="perfil-senha">
        <p className="mt-1.5 text-[14.5px] leading-6 text-mk-soft">
          Ao trocar sua senha, todos os outros aparelhos conectados são desconectados automaticamente.
        </p>

        <form ref={passwordFormRef} onSubmit={handlePasswordSubmit} noValidate className="mt-4 max-w-[30rem] space-y-4">
          {pwNotice ? (
            <Notice tone={pwNotice.tone}>
              <p>{pwNotice.text}</p>
              {pwNotice.rateLimited ? (
                <p className="mt-1">
                  Esqueceu a senha atual?{" "}
                  <Link href="/conta/esqueci-senha" className="font-semibold underline underline-offset-4">
                    Use Esqueci minha senha
                  </Link>
                  .
                </p>
              ) : null}
            </Notice>
          ) : null}

          <PasswordField
            name="currentPassword"
            label="Senha atual"
            autoComplete="current-password"
            maxLength={128}
            required
            placeholder="Digite sua senha atual"
            value={currentPassword}
            onChange={(e) => {
              setCurrentPassword(e.target.value);
              if (pwFields.currentPassword) setPwFields((prev) => ({ ...prev, currentPassword: "" }));
            }}
            error={pwFields.currentPassword || undefined}
          />

          <PasswordField
            name="newPassword"
            label="Nova senha"
            autoComplete="new-password"
            maxLength={128}
            required
            placeholder="Crie uma nova senha"
            value={newPassword}
            onChange={(e) => {
              setNewPassword(e.target.value);
              if (pwFields.newPassword) setPwFields((prev) => ({ ...prev, newPassword: "" }));
            }}
            error={pwFields.newPassword || undefined}
            strength={{ email: profile.email, name: profile.name }}
          />

          <PasswordField
            name="confirmPassword"
            label="Repita a nova senha"
            autoComplete="new-password"
            maxLength={128}
            required
            placeholder="Digite a nova senha novamente"
            value={confirmPassword}
            onChange={(e) => {
              setConfirmPassword(e.target.value);
              if (pwFields.confirmPassword) setPwFields((prev) => ({ ...prev, confirmPassword: "" }));
            }}
            error={pwFields.confirmPassword || undefined}
          />

          <div className="pt-1">
            <SubmitButton pending={pwPending}>Alterar senha</SubmitButton>
          </div>
        </form>
      </Panel>

      <Panel title="Aparelhos conectados" headingId="perfil-sessoes">
        <p className="mt-1.5 text-[14.5px] leading-6 text-mk-soft">
          Usou outro celular ou computador? Encerre o acesso nos outros aparelhos ou saia desta conta.
        </p>

        {sessionNotice ? (
          <div className="mt-4">
            <Notice tone={sessionNotice.tone}>{sessionNotice.text}</Notice>
          </div>
        ) : null}

        <div className="mt-4 flex flex-wrap gap-3">
          <button type="button" onClick={handleRevokeOthers} disabled={revokePending} className={BTN_SECONDARY}>
            {revokePending ? (
              <LoaderCircle className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
            ) : (
              <MonitorSmartphone className="h-4 w-4" aria-hidden="true" />
            )}
            {revokePending ? "Encerrando..." : "Sair dos outros aparelhos"}
          </button>

          <LogoutButton
            label="Sair desta conta"
            className="inline-flex min-h-12 items-center justify-center gap-2 rounded-[16px] border border-mk-line bg-white px-5 text-[15px] font-semibold text-mk-ink transition-colors hover:bg-mk-action-tint hover:text-cobalt-700 disabled:opacity-60"
            onError={(message) => setSessionNotice({ tone: "error", text: message })}
          />
        </div>
      </Panel>
    </div>
  );
}
