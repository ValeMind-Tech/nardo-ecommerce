"use client";

import { forwardRef, useId, useState, type InputHTMLAttributes, type ReactNode } from "react";
import { AlertCircle, CheckCircle2, Eye, EyeOff, Info, LoaderCircle } from "lucide-react";
import { errorKeysInOrder, passwordStrength, type FieldErrors } from "@/lib/customer-ui";

/* Botões e campos da área do cliente: superfícies claras do Maré, ação em azul royal, alvos de 48 px. */
export const BTN_PRIMARY =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-[16px] bg-[#154cb8] px-6 text-[15px] font-semibold text-white transition-[background-color,transform] hover:bg-[#113f9b] active:scale-[.98] disabled:cursor-not-allowed disabled:bg-[#154cb8]/60 disabled:active:scale-100";
export const BTN_SECONDARY =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-[16px] bg-mk-action-tint px-5 text-[15px] font-semibold text-cobalt-700 transition-[background-color,transform] hover:bg-[#d5e2ff] active:scale-[.98] disabled:cursor-not-allowed disabled:opacity-60";
export const BTN_DANGER =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-[14px] bg-brick-600 px-4 text-[14px] font-semibold text-white transition-colors hover:bg-[#7f3820] disabled:opacity-60";
export const LINK = "font-semibold text-cobalt-700 underline-offset-4 hover:underline";
export const INPUT =
  "block h-12 w-full rounded-[14px] border border-mk-soft/55 bg-white px-3.5 text-[16px] text-mk-ink placeholder:text-mk-soft/80 transition-[border-color,box-shadow] focus:border-[#154cb8] focus:outline-none focus:ring-2 focus:ring-[#154cb8]/25 aria-[invalid=true]:border-brick-600 aria-[invalid=true]:ring-brick-600/15";

type FieldProps = Omit<InputHTMLAttributes<HTMLInputElement>, "id"> & {
  label: string;
  error?: string;
  hint?: ReactNode;
  optional?: boolean;
  id?: string;
};

function describedBy(...ids: Array<string | false | undefined>): string | undefined {
  const list = ids.filter(Boolean).join(" ");
  return list || undefined;
}

export function FieldError({ id, children }: { id: string; children?: string }) {
  if (!children) return null;
  return (
    <p id={id} className="mt-1.5 flex items-start gap-1.5 text-[13.5px] font-medium leading-5 text-brick-600">
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      {children}
    </p>
  );
}

export const Field = forwardRef<HTMLInputElement, FieldProps>(function Field({ label, error, hint, optional, id, className = "", ...input }, ref) {
  const auto = useId();
  const fieldId = id ?? auto;
  const hintId = hint ? `${fieldId}-dica` : undefined;
  const errorId = error ? `${fieldId}-erro` : undefined;
  return (
    <div className={className}>
      <label htmlFor={fieldId} className="block text-[14px] font-semibold text-mk-ink">
        {label}
        {optional ? <span className="font-normal text-mk-soft"> (opcional)</span> : null}
      </label>
      <input
        ref={ref}
        id={fieldId}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(errorId, hintId)}
        className={`${INPUT} mt-1.5`}
        {...input}
      />
      <FieldError id={`${fieldId}-erro`}>{error}</FieldError>
      {hint ? (
        <p id={hintId} className="mt-1.5 text-[13px] leading-5 text-mk-soft">
          {hint}
        </p>
      ) : null}
    </div>
  );
});

type PasswordProps = Omit<FieldProps, "type"> & { strength?: { email?: string; name?: string } | false };

/** Campo de senha com botão de mostrar e, no cadastro, o indicador de força. */
export const PasswordField = forwardRef<HTMLInputElement, PasswordProps>(function PasswordField(
  { label, error, hint, id, className = "", strength = false, value, ...input },
  ref,
) {
  const auto = useId();
  const fieldId = id ?? auto;
  const [visible, setVisible] = useState(false);
  const hintId = hint ? `${fieldId}-dica` : undefined;
  const errorId = error ? `${fieldId}-erro` : undefined;
  const meterId = strength !== false ? `${fieldId}-forca` : undefined;
  return (
    <div className={className}>
      <label htmlFor={fieldId} className="block text-[14px] font-semibold text-mk-ink">
        {label}
      </label>
      <div className="relative mt-1.5">
        <input
          ref={ref}
          id={fieldId}
          type={visible ? "text" : "password"}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          value={value}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy(errorId, hintId, meterId)}
          className={`${INPUT} pr-14`}
          {...input}
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-pressed={visible}
          aria-controls={fieldId}
          aria-label={visible ? "Ocultar senha" : "Mostrar senha"}
          className="absolute inset-y-0 right-0.5 my-auto flex h-11 w-12 items-center justify-center rounded-[12px] text-mk-soft transition-colors hover:text-mk-ink"
        >
          {visible ? <EyeOff className="h-5 w-5" aria-hidden="true" /> : <Eye className="h-5 w-5" aria-hidden="true" />}
        </button>
      </div>
      <FieldError id={`${fieldId}-erro`}>{error}</FieldError>
      {strength !== false ? <StrengthMeter id={meterId!} password={String(value ?? "")} context={strength} /> : null}
      {hint ? (
        <p id={hintId} className="mt-1.5 text-[13px] leading-5 text-mk-soft">
          {hint}
        </p>
      ) : null}
    </div>
  );
});

const TONES = ["bg-mk-line", "bg-brick-600", "bg-[#a36b10]", "bg-mk-deal", "bg-mk-deal"] as const;

function StrengthMeter({ id, password, context }: { id: string; password: string; context: { email?: string; name?: string } }) {
  const { score, label, tip } = passwordStrength(password, context);
  const empty = password.length === 0;
  return (
    <div id={id} className="mt-2">
      <div className="grid grid-cols-4 gap-1" aria-hidden="true">
        {[1, 2, 3, 4].map((step) => (
          <span key={step} className={`h-1.5 rounded-full transition-colors duration-200 ${!empty && score >= step ? TONES[score] : "bg-mk-line"}`} />
        ))}
      </div>
      <p className="mt-1.5 text-[13px] leading-5 text-mk-soft" aria-live="polite">
        {empty ? (
          "Use pelo menos 8 caracteres. Uma frase fácil de lembrar é uma boa senha."
        ) : (
          <>
            <span className="font-semibold text-mk-ink">Força: {label}.</span> {tip}
          </>
        )}
      </p>
    </div>
  );
}

export function Checkbox({
  checked,
  onChange,
  children,
  error,
  name,
  describedById,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  children: ReactNode;
  error?: boolean;
  name?: string;
  describedById?: string;
}) {
  return (
    <label className="flex min-h-11 cursor-pointer items-start gap-3 py-1.5 text-[14.5px] leading-6 text-mk-ink">
      <input
        type="checkbox"
        name={name}
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedById}
        className="mt-0.5 h-5 w-5 shrink-0 cursor-pointer rounded-[6px] accent-[#154cb8]"
      />
      <span>{children}</span>
    </label>
  );
}

type Tone = "error" | "success" | "info";
const NOTICE: Record<Tone, { box: string; icon: typeof Info }> = {
  error: { box: "border-brick-600/25 bg-brick-50 text-[#7a3318]", icon: AlertCircle },
  success: { box: "border-mk-deal/25 bg-[#e9f6ef] text-[#05542e]", icon: CheckCircle2 },
  info: { box: "border-[#154cb8]/15 bg-mk-action-tint text-mk-ink", icon: Info },
};

/** Aviso do topo do formulário. Erros são anunciados na hora (alert); o resto, com calma (status). */
export function Notice({ tone, children, title, className = "" }: { tone: Tone; children?: ReactNode; title?: string; className?: string }) {
  const { box, icon: Icon } = NOTICE[tone];
  return (
    <div role={tone === "error" ? "alert" : "status"} className={`flex gap-3 rounded-[16px] border px-4 py-3 text-[14.5px] leading-6 ${box} ${className}`}>
      <Icon className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
      <div className="min-w-0">
        {title ? <p className="font-semibold">{title}</p> : null}
        {children ? <div className={title ? "mt-0.5" : ""}>{children}</div> : null}
      </div>
    </div>
  );
}

export function SubmitButton({ pending, children, className = "", disabled }: { pending: boolean; children: ReactNode; className?: string; disabled?: boolean }) {
  return (
    <button type="submit" disabled={pending || disabled} aria-disabled={pending || disabled} className={`${BTN_PRIMARY} ${className}`}>
      {pending ? (
        <>
          <LoaderCircle className="h-5 w-5 animate-spin motion-reduce:animate-none" aria-hidden="true" />
          Aguarde...
        </>
      ) : (
        children
      )}
    </button>
  );
}

/** Coloca o foco no primeiro campo com erro, para o teclado e o leitor de tela irem direto ao problema. */
export function focusFirstError(form: HTMLFormElement | null, keys: readonly string[], errors?: FieldErrors): void {
  if (!form) return;
  const candidates = errors ? errorKeysInOrder(keys, errors) : keys;
  for (const key of candidates) {
    const element = form.querySelector<HTMLElement>(`[name="${key}"]`);
    if (element) {
      element.focus();
      return;
    }
  }
}
