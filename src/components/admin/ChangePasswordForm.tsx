"use client";

import { useActionState } from "react";
import { KeyRound } from "lucide-react";
import { changePasswordAction, type ActionState } from "@/app/admin/actions";

const FIELD =
  "mt-1.5 h-11 w-full rounded-[10px] border border-mk-line bg-white px-3 text-[15px] text-mk-ink outline-none transition-colors focus:border-cobalt-700 focus:ring-2 focus:ring-cobalt-700/15";

export function ChangePasswordForm() {
  const [state, action] = useActionState<ActionState, FormData>(changePasswordAction, null);

  return (
    <form action={action} className="mt-4 flex max-w-md flex-col gap-3">
      <div>
        <label htmlFor="currentPassword" className="block text-[13px] font-semibold text-mk-ink">
          Senha atual
        </label>
        <input
          id="currentPassword"
          name="currentPassword"
          type="password"
          autoComplete="current-password"
          required
          className={FIELD}
        />
      </div>
      <div>
        <label htmlFor="newPassword" className="block text-[13px] font-semibold text-mk-ink">
          Nova senha
        </label>
        <input
          id="newPassword"
          name="newPassword"
          type="password"
          autoComplete="new-password"
          minLength={8}
          required
          className={FIELD}
        />
        <p className="mt-1 text-[12px] text-mk-soft">Pelo menos 8 caracteres.</p>
      </div>
      <div>
        <label htmlFor="confirmPassword" className="block text-[13px] font-semibold text-mk-ink">
          Repetir a nova senha
        </label>
        <input
          id="confirmPassword"
          name="confirmPassword"
          type="password"
          autoComplete="new-password"
          minLength={8}
          required
          className={FIELD}
        />
      </div>

      {state?.error ? (
        <p role="alert" className="rounded-[10px] bg-brick-50 px-3 py-2.5 text-[13px] font-medium text-brick-600">
          {state.error}
        </p>
      ) : null}

      <button
        type="submit"
        className="mt-1 inline-flex min-h-11 w-fit items-center gap-2 rounded-[11px] bg-cobalt-700 px-4 text-[14px] font-semibold text-white transition-colors hover:bg-cobalt-800"
      >
        <KeyRound className="h-4 w-4" aria-hidden="true" />
        Salvar nova senha
      </button>
    </form>
  );
}
