import Link from "next/link";
import { Pencil, Plus, Ticket } from "lucide-react";
import { PageHeader } from "@/components/admin/PageHeader";
import { PromoForm } from "@/components/admin/PromoForm";
import { DeleteButton, SuccessBanner } from "@/components/admin/FormParts";
import { deletePromoAction } from "@/app/admin/actions";
import { listPromosWithStatus } from "@/lib/db";
import { formatBRL } from "@/lib/catalog";
import { requireAdmin } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function AdminPromosPage({
  searchParams,
}: {
  searchParams: Promise<{ editar?: string; salvo?: string; excluido?: string; nova?: string }>;
}) {
  await requireAdmin();
  const { editar, salvo, excluido, nova } = await searchParams;
  const promos = listPromosWithStatus();
  const editing = editar ? promos.find(({ promo }) => promo.code === editar) : undefined;
  const showForm = nova === "1" || Boolean(editing);
  const banner = salvo ? `Cupom “${salvo}” salvo.` : excluido ? "Cupom excluído." : undefined;

  return (
    <>
      <PageHeader
        title="Cupons"
        description="Códigos que o cliente aplica no checkout. O desconto é validado na hora."
        action={
          !showForm ? (
            <Link
              href="/admin/cupons?nova=1"
              className="inline-flex min-h-11 items-center gap-2 rounded-[12px] bg-cobalt-700 px-4 text-[14px] font-semibold text-white transition-colors hover:bg-cobalt-800"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Novo cupom
            </Link>
          ) : null
        }
      />

      <div className="mt-4">
        <SuccessBanner message={banner} />
      </div>

      {showForm ? (
        <section className="mt-5 rounded-[18px] border border-mk-line bg-white p-5">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-[18px] font-bold text-mk-ink">
              {editing ? `Editar ${editing.promo.code}` : "Novo cupom"}
            </h2>
            <Link href="/admin/cupons" className="text-[13px] font-semibold text-mk-soft hover:text-mk-ink">
              Fechar
            </Link>
          </div>
          <PromoForm key={editing?.promo.code ?? "nova"} promo={editing?.promo} active={editing?.active ?? true} />
        </section>
      ) : null}

      {promos.length === 0 ? (
        <div className="mt-6 rounded-[18px] border border-dashed border-mk-line bg-white px-6 py-14 text-center">
          <Ticket className="mx-auto h-8 w-8 text-mk-soft" aria-hidden="true" />
          <p className="mt-3 font-display text-[18px] font-bold text-mk-ink">Nenhum cupom cadastrado</p>
          <p className="mt-1 text-[14px] text-mk-soft">Crie o primeiro código de desconto da loja.</p>
        </div>
      ) : (
        <ul className="mt-5 grid gap-3 sm:grid-cols-2">
          {promos.map(({ promo, active }) => (
            <li key={promo.code} className="flex flex-col rounded-[18px] border border-mk-line bg-white p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-mono text-[17px] font-bold tracking-wide text-mk-ink">{promo.code}</p>
                  <p className="mt-1 text-[13px] leading-5 text-mk-soft">{promo.label}</p>
                </div>
                <span
                  className={`shrink-0 rounded-full px-2.5 py-1 text-[12px] font-semibold ${
                    active ? "bg-mk-deal/[0.08] text-mk-deal" : "bg-[#f2f5fb] text-mk-soft"
                  }`}
                >
                  {active ? "Ativo" : "Pausado"}
                </span>
              </div>
              <p className="mt-3 text-[14px] font-semibold text-mk-ink">
                {promo.kind === "percent" ? `${promo.percent}% de desconto` : `${formatBRL(promo.amount)} de desconto`}
                {promo.minSubtotal ? (
                  <span className="font-normal text-mk-soft"> · mínimo de {formatBRL(promo.minSubtotal)}</span>
                ) : null}
              </p>
              <div className="mt-auto flex items-center gap-1 pt-4">
                <Link
                  href={`/admin/cupons?editar=${encodeURIComponent(promo.code)}`}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-[10px] px-2.5 text-[13px] font-semibold text-cobalt-700 hover:bg-cobalt-50"
                >
                  <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                  Editar
                </Link>
                <form action={deletePromoAction}>
                  <input type="hidden" name="code" value={promo.code} />
                  <DeleteButton />
                </form>
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
