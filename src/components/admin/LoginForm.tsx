"use client";

import { useActionState } from "react";
import { keepTypedValues } from "@/components/admin/FormParts";
import { LockKeyhole, UserRound } from "lucide-react";
import { loginAction, type ActionState } from "@/app/admin/actions";

export function LoginForm() {
  const [state, action] = useActionState<ActionState, FormData>(loginAction, null);
  return (
    <form action={action} ref={keepTypedValues} className="mt-6">
      <label htmlFor="username" className="block text-[13px] font-semibold text-mk-ink">
        Usuário
      </label>
      <div className="relative mt-1.5">
        <UserRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-mk-soft" aria-hidden="true" />
        <input
          id="username"
          name="username"
          type="text"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          required
          autoFocus
          className="h-12 w-full rounded-[12px] border border-mk-line bg-white pl-10 pr-3 text-[16px] text-mk-ink outline-none transition-colors focus:border-cobalt-700 focus:ring-2 focus:ring-cobalt-700/15"
          placeholder="Seu usuário"
        />
      </div>

      <label htmlFor="password" className="mt-4 block text-[13px] font-semibold text-mk-ink">
        Senha
      </label>
      <div className="relative mt-1.5">
        <LockKeyhole className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-mk-soft" aria-hidden="true" />
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          className="h-12 w-full rounded-[12px] border border-mk-line bg-white pl-10 pr-3 text-[16px] text-mk-ink outline-none transition-colors focus:border-cobalt-700 focus:ring-2 focus:ring-cobalt-700/15"
          placeholder="Digite sua senha"
        />
      </div>

      {state?.error ? (
        <p role="alert" className="mt-3 rounded-[12px] bg-brick-50 px-3 py-2.5 text-[13px] font-medium text-brick-600">
          {state.error}
        </p>
      ) : null}
      <button
        type="submit"
        className="mt-4 flex h-12 w-full items-center justify-center rounded-[12px] bg-cobalt-700 text-[15px] font-semibold text-white transition-colors hover:bg-cobalt-800"
      >
        Entrar no painel
      </button>
    </form>
  );
}
