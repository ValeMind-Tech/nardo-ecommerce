"use client";

import { useFormStatus } from "react-dom";
import type { ActionState } from "@/app/admin/actions";

/**
 * O React limpa o formulário depois de toda action, mesmo quando ela devolve erro, e o lojista
 * perderia o que digitou e a foto escolhida. Cancelar o reset mantém tudo na tela para corrigir.
 * Use como `ref` do form: o ouvinte precisa ser nativo, porque o React ignora `onReset` nesse momento.
 */
export function keepTypedValues(form: HTMLFormElement | null) {
  if (!form) return;
  const cancel = (event: Event) => event.preventDefault();
  form.addEventListener("reset", cancel);
  return () => form.removeEventListener("reset", cancel);
}

export const inputClass =
  "mt-1.5 h-11 w-full rounded-[12px] border border-mk-line bg-white px-3 text-[15px] text-mk-ink outline-none transition-colors placeholder:text-mk-soft focus:border-cobalt-700 focus:ring-2 focus:ring-cobalt-700/15";
export const areaClass =
  "mt-1.5 w-full rounded-[12px] border border-mk-line bg-white px-3 py-2.5 text-[15px] text-mk-ink outline-none transition-colors placeholder:text-mk-soft focus:border-cobalt-700 focus:ring-2 focus:ring-cobalt-700/15";
export const labelClass = "block text-[13px] font-semibold text-mk-ink";
export const hintClass = "mt-1 text-[12px] leading-4 text-mk-soft";

export function SubmitButton({
  children,
  className = "",
  pendingLabel = "Salvando...",
}: {
  children: React.ReactNode;
  className?: string;
  pendingLabel?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-[12px] bg-cobalt-700 px-5 text-[14px] font-semibold text-white transition-colors hover:bg-cobalt-800 disabled:cursor-wait disabled:opacity-60 ${className}`}
    >
      {pending ? pendingLabel : children}
    </button>
  );
}

export function FormMessage({ state }: { state: ActionState }) {
  if (!state?.error && !state?.success) return null;
  return (
    <p
      role="status"
      className={`rounded-[12px] px-3 py-2.5 text-[13px] font-medium ${
        state.error ? "bg-brick-50 text-brick-600" : "bg-mk-deal/[0.08] text-mk-deal"
      }`}
    >
      {state.error ?? state.success}
    </p>
  );
}

export function DeleteButton({
  label = "Excluir",
  className = "",
  disabled = false,
  title,
  confirmMessage = "Tem certeza? Essa ação não pode ser desfeita.",
}: {
  label?: string;
  className?: string;
  disabled?: boolean;
  title?: string;
  confirmMessage?: string;
}) {
  return (
    <button
      type="submit"
      disabled={disabled}
      title={title}
      onClick={(event) => {
        if (disabled) {
          event.preventDefault();
          return;
        }
        if (!window.confirm(confirmMessage)) event.preventDefault();
      }}
      className={`inline-flex min-h-9 items-center rounded-[10px] px-2.5 text-[13px] font-semibold text-brick-600 transition-colors enabled:hover:bg-brick-50 disabled:cursor-not-allowed disabled:text-mk-soft disabled:opacity-70 ${className}`}
    >
      {label}
    </button>
  );
}

export function SuccessBanner({ message }: { message?: string }) {
  if (!message) return null;
  return <p className="rounded-[12px] bg-mk-deal/[0.08] px-3 py-2.5 text-[13px] font-medium text-mk-deal">{message}</p>;
}
