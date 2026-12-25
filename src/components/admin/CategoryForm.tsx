"use client";

import { useActionState } from "react";
import Link from "next/link";
import { categoryAction, type ActionState } from "@/app/admin/actions";
import { FormMessage, SubmitButton, areaClass, hintClass, inputClass, labelClass, keepTypedValues } from "@/components/admin/FormParts";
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

export function CategoryForm({
  category,
  categories,
  defaultParentSlug,
}: {
  category?: Category;
  categories: Category[];
  defaultParentSlug?: string;
}) {
  const [state, action] = useActionState<ActionState, FormData>(categoryAction, null);
  const parents = categories.filter((item) => !item.parentSlug && item.slug !== category?.slug);
  const hasChildren = category ? categories.some((item) => item.parentSlug === category.slug) : false;
  const defaultParent = category?.parentSlug ?? defaultParentSlug ?? "";
  const parentHint = categories.find((item) => item.slug === defaultParent);
  const defaultIcon = category?.icon ?? parentHint?.icon ?? "smartphone";

  return (
    <form action={action} ref={keepTypedValues} className="mt-4 grid gap-4 sm:grid-cols-2">
      {category ? <input type="hidden" name="originalSlug" value={category.slug} /> : null}
      <div>
        <label className={labelClass} htmlFor="name">
          Nome da categoria
        </label>
        <input
          id="name"
          name="name"
          required
          defaultValue={category?.name}
          placeholder={parentHint ? "Capas MagSafe" : "Capas e proteção"}
          className={inputClass}
        />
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
        <p className={hintClass}>Aparece nas etiquetas e nos atalhos da home.</p>
      </div>
      <div>
        <label className={labelClass} htmlFor="parentSlug">
          Categoria pai
        </label>
        {hasChildren ? (
          <>
            <input type="hidden" name="parentSlug" value="" />
            <div className={`${inputClass} flex items-center bg-[#f2f5fb] text-mk-soft`}>Categoria principal</div>
            <p className={hintClass}>Esta categoria tem subcategorias, então continua como principal.</p>
          </>
        ) : (
          <>
            <select id="parentSlug" name="parentSlug" defaultValue={defaultParent} className={inputClass}>
              <option value="">Nenhuma — categoria principal</option>
              {parents.map((parent) => (
                <option key={parent.slug} value={parent.slug}>
                  Subcategoria de {parent.name}
                </option>
              ))}
            </select>
            <p className={hintClass}>
              {defaultParent ? "Cria uma subcategoria dentro da categoria escolhida." : "Escolha uma categoria para criar uma subcategoria."}
            </p>
          </>
        )}
      </div>
      <div>
        <label className={labelClass} htmlFor="icon">
          Ícone
        </label>
        <select id="icon" name="icon" defaultValue={defaultIcon} className={inputClass}>
          {ICONS.map((icon) => (
            <option key={icon.value} value={icon.value}>
              {icon.label}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label className={labelClass} htmlFor="slug">
          Endereço
        </label>
        <input
          id="slug"
          name="slug"
          defaultValue={category?.slug}
          disabled={Boolean(category)}
          placeholder="capas"
          className={`${inputClass} disabled:bg-[#f2f5fb] disabled:text-mk-soft`}
        />
        <p className={hintClass}>
          {category
            ? "O endereço não pode ser alterado depois de criado."
            : "Usado em /catalogo?categoria=… — deixe vazio para gerar pelo nome."}
        </p>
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
        <SubmitButton>{category ? "Salvar categoria" : parentHint ? "Criar subcategoria" : "Criar categoria"}</SubmitButton>
        {category ? (
          <Link href="/admin/categorias" className="text-[13px] font-semibold text-mk-soft hover:text-mk-ink">
            Cancelar edição
          </Link>
        ) : null}
      </div>
    </form>
  );
}
