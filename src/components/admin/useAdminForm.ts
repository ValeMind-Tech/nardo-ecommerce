"use client";

import { unstable_rethrow } from "next/navigation";
import { useActionState } from "react";
import type { ActionState } from "@/app/admin/actions";

/**
 * Se a internet cair ou a sessão expirar ao salvar, a falha vira uma mensagem no formulário.
 * Sem isso a página de erro toma o lugar do formulário e o lojista perde o que digitou.
 */
export function useAdminForm(action: (previous: ActionState, form: FormData) => Promise<ActionState>) {
  return useActionState<ActionState, FormData>(async (previous, form) => {
    try {
      return await action(previous, form);
    } catch (error) {
      unstable_rethrow(error);
      return {
        error: "Não deu para salvar. Confira a internet ou entre no painel em outra aba e toque em salvar de novo. O que você digitou continua aqui.",
      };
    }
  }, null);
}
