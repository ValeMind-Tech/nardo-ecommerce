"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";

/** Busca larga de marketplace: campo branco de canto quase reto e lupa à direita, separada por um fio. */
export function SearchForm({ id, onDone }: { id: string; onDone?: () => void }) {
  const router = useRouter();
  const [query, setQuery] = useState("");

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const q = query.trim();
    onDone?.();
    router.push(q ? `/catalogo?q=${encodeURIComponent(q)}` : "/catalogo");
  }

  return (
    <form
      onSubmit={submit}
      role="search"
      className="relative flex h-11 w-full items-stretch rounded-[3px] bg-white shadow-[0_1px_2px_rgb(0_0_0/0.25)] focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-white"
    >
      <label htmlFor={id} className="sr-only">
        Buscar no catálogo
      </label>
      <input
        id={id}
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Buscar capas, perfumes, caixas de som e mais"
        className="min-w-0 flex-1 rounded-l-[3px] bg-transparent pl-4 pr-2 text-base text-mk-ink placeholder:text-mk-soft focus:outline-none lg:text-[15px]"
      />
      <span aria-hidden="true" className="my-2.5 w-px bg-mk-line" />
      <button
        type="submit"
        aria-label="Buscar"
        className="flex w-12 shrink-0 items-center justify-center rounded-r-[3px] text-mk-soft transition-colors hover:text-cobalt-700 focus-visible:outline-offset-[-3px]"
      >
        <Search className="h-5 w-5" aria-hidden="true" />
      </button>
    </form>
  );
}
