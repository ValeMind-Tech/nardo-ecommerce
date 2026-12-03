import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { CategoryIcon } from "@/components/home/CategoryIcon";
import { CATEGORIES } from "@/data/categories";

export function CategoryMedallions() {
  return (
    <section aria-labelledby="departamentos-heading" className="nv-section-tight border-b border-[#dce4f0] bg-white">
      <div className="nv-container">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2
              id="departamentos-heading"
              className="font-display text-3xl font-extrabold uppercase text-[#0b1f4b] sm:text-4xl"
            >
              Navegue por Departamento
            </h2>
            <p className="mt-1.5 text-sm text-[#475569] sm:text-base">
              As mesmas seções que você acompanha nos destaques do {` `}
              <span className="font-semibold text-[#164bb8]">@atacado_nardoevera</span>.
            </p>
          </div>
          <Link
            href="/catalogo"
            className="inline-flex items-center gap-1.5 text-sm font-bold text-[#164bb8] transition hover:text-[#103a94]"
          >
            Ver catálogo completo
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        {/* Medalhões circulares NV: azul royal com borda e ícone line-art dourado */}
        <div className="mt-8 grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-4 lg:grid-cols-8">
          {CATEGORIES.map((category) => (
            <Link
              key={category.slug}
              href={`/catalogo?categoria=${category.slug}`}
              className="group flex flex-col items-center text-center"
            >
              <span className="flex h-20 w-20 items-center justify-center rounded-full border-2 border-[#e8c563] bg-[#164bb8] text-[#e8c563] shadow-[0_8px_18px_-10px_rgba(22,75,184,0.65)] ring-4 ring-[#e9f0fd] transition-all duration-200 group-hover:-translate-y-1 group-hover:bg-[#0b1f4b] group-hover:ring-[#fbf5e4]">
                <CategoryIcon icon={category.icon} className="h-8 w-8" />
              </span>
              <span className="mt-3 text-sm font-bold leading-tight text-[#0b1f4b] transition group-hover:text-[#164bb8]">
                {category.name}
              </span>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
