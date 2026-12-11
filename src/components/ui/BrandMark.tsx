import Link from "next/link";
import { withBasePath } from "@/lib/assets";

/** Logo oficial NV com o nome da loja. "dark" é para a faixa cobalto do topo. */
export function BrandMark({ tone = "light", compact = false }: { tone?: "light" | "dark"; compact?: boolean }) {
  const dark = tone === "dark";
  return (
    <Link
      href="/"
      aria-label="Atacado Nardo e Vera, página inicial"
      className={`flex min-h-11 shrink-0 items-center gap-2.5 ${dark ? "focus-visible:outline-white" : ""}`}
    >
      <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-white ring-1 ring-black/10">
        <img src={withBasePath("/brand/logo-nv.webp")} alt="" width={36} height={36} className="h-9 w-9 object-contain" />
      </span>
      <span className={`flex flex-col leading-none ${compact ? "max-sm:hidden" : ""}`}>
        <span className={`text-[11px] font-semibold ${dark ? "text-cobalt-100" : "text-mk-soft"}`}>Atacado</span>
        <span className={`mt-0.5 text-[19px] font-bold ${dark ? "text-white" : "text-cobalt-900"}`}>Nardo e Vera</span>
      </span>
    </Link>
  );
}
