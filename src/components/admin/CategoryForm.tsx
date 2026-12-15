"use client";

import { useActionState } from "react";
import Link from "next/link";
import { categoryAction, type ActionState } from "@/app/admin/actions";
import { FormMessage, SubmitButton, areaClass, hintClass, inputClass, labelClass } from "@/components/admin/FormParts";
import type { Category, CategoryIconKey } from "@/lib/catalog-types";

const ICONS: Array<{ value: CategoryIconKey; label: string }> = [
  { value: "smartphone", label: "Celular e eletrônicos" },
  { value: "sparkles", label: "Beleza e perfumaria" },
  { value: "speaker", label: "Som e acessórios" },
  { value: "droplets", label: "Perfumes e fragrâncias" },
  { value: "baby", label: "Infantil" },
  { value: "palette", label: "Maquiagem" },
  { value: "wrench", label: "Ferramentas" },
  { value: "cup", label: "Utilidades e casa" },
];

export function CategoryForm({ category }: { category?: Category }) {
  const [state, action] = useActionState<ActionState, FormData>(categoryAction, null);

  return (
    <form action={action} className="mt-4 grid gap-4 sm:grid-cols-2">
      {category ? <input type="hidden" name="originalSlug" value={category.slug} /> : null}
      <div>
        <label className={labelClass} htmlFor="name">
          Nome da categoria
        </label>
        <input id="name" name="name" required defaultValue={category?.name} placeholder="Capas e proteção" className={inputClass} />
      </div>
      <div>
        <label className={labelClass} htmlFor="shortName">
          Nome curto
        </label>
        <input
          id="shortName"
          name="shortName"
          required
          defaultValue={category?.shortName}
          placeholder="Capas"
          className={inputClass}
        />
      </div>
      <div>
        <label className={labelClass} htmlFor="slug">
          Endereço
        </label>
        <input
          id="slug"
          name="slug"
          required
          defaultValue={category?.slug}
          disabled={Boolean(category)}
          placeholder="capas"
          className={`${inputClass} disabled:bg-[#f2f5fb] disabled:text-mk-soft`}
        />
        <p className={hintClass}>{category ? "O endereço não pode ser alterado depois de criado." : "Deixe como está para usar o nome."}</p>
      </div>
      <div>
        <label className={labelClass} htmlFor="icon">
          Ícone
        </label>
        <select id="icon" name="icon" defaultValue={category?.icon ?? "smartphone"} className={inputClass}>
          {ICONS.map((icon) => (
            <option key={icon.value} value={icon.value}>
              {icon.label}
            </option>
          ))}
        </select>
      </div>
      <div className="sm:col-span-2">
        <label className={labelClass} htmlFor="description">
          Descrição
        </label>
        <textarea
          id="description"
          name="description"
          rows={3}
          required
          defaultValue={category?.description}
          placeholder="O que o cliente encontra nesta categoria"
          className={areaClass}
        />
      </div>
      <div className="sm:col-span-2">
        <FormMessage state={state} />
      </div>
      <div className="flex items-center gap-3 sm:col-span-2">
        <SubmitButton>{category ? "Salvar categoria" : "Criar categoria"}</SubmitButton>
        {category ? (
          <Link href="/admin/categorias" className="text-[13px] font-semibold text-mk-soft hover:text-mk-ink">
            Cancelar edição
          </Link>
        ) : null}
      </div>
    </form>
  );
}
