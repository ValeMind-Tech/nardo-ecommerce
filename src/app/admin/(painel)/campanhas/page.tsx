import Link from "next/link";
import { Images, Pencil, Plus } from "lucide-react";
import { PageHeader } from "@/components/admin/PageHeader";
import { CampaignForm } from "@/components/admin/CampaignForm";
import { DeleteButton, SuccessBanner } from "@/components/admin/FormParts";
import { deleteCampaignAction } from "@/app/admin/actions";
import { listCampaignsWithMeta, listProducts } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function AdminCampaignsPage({
  searchParams,
}: {
  searchParams: Promise<{ editar?: string; salvo?: string; excluida?: string; nova?: string }>;
}) {
  await requireAdmin();
  const { editar, salvo, excluida, nova } = await searchParams;
  const campaigns = listCampaignsWithMeta();
  const products = listProducts();
  const productName = new Map(products.map((product) => [product.id, product.name]));
  const editing = editar ? campaigns.find(({ campaign }) => campaign.id === editar) : undefined;
  const showForm = nova === "1" || Boolean(editing);
  const banner = salvo ? `Campanha “${salvo}” salva.` : excluida ? "Campanha excluída." : undefined;

  return (
    <>
      <PageHeader
        title="Campanhas"
        description="As peças grandes da vitrine: foto, título, produto em destaque e vídeos ao lado."
        action={
          !showForm ? (
            <Link
              href="/admin/campanhas?nova=1"
              className="inline-flex min-h-11 items-center gap-2 rounded-[12px] bg-cobalt-700 px-4 text-[14px] font-semibold text-white transition-colors hover:bg-cobalt-800"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Nova campanha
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
              {editing ? `Editar ${editing.campaign.title}` : "Nova campanha"}
            </h2>
            <Link href="/admin/campanhas" className="text-[13px] font-semibold text-mk-soft hover:text-mk-ink">
              Fechar
            </Link>
          </div>
          <CampaignForm
            key={editing?.campaign.id ?? "nova"}
            campaign={editing?.campaign}
            products={products}
            active={editing?.active ?? true}
            sortOrder={editing?.sortOrder}
          />
        </section>
      ) : null}

      {campaigns.length === 0 ? (
        <div className="mt-6 rounded-[18px] border border-dashed border-mk-line bg-white px-6 py-14 text-center">
          <Images className="mx-auto h-8 w-8 text-mk-soft" aria-hidden="true" />
          <p className="mt-3 font-display text-[18px] font-bold text-mk-ink">Nenhuma campanha cadastrada</p>
          <p className="mt-1 text-[14px] text-mk-soft">Crie a primeira peça da vitrine.</p>
        </div>
      ) : (
        <ul className="mt-5 grid gap-3 sm:grid-cols-2">
          {campaigns.map(({ campaign, active }) => (
            <li key={campaign.id} className="overflow-hidden rounded-[18px] border border-mk-line bg-white">
              <div className="relative aspect-[16/7] bg-[#eef3fb]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={campaign.photo} alt="" className="h-full w-full object-cover" />
                <span
                  className={`absolute left-3 top-3 rounded-full px-2.5 py-1 text-[12px] font-semibold backdrop-blur ${
                    active ? "bg-white/90 text-mk-deal" : "bg-cobalt-950/70 text-white"
                  }`}
                >
                  {active ? "Publicada" : "Pausada"}
                </span>
              </div>
              <div className="p-4">
                <p className="font-display text-[17px] font-bold text-mk-ink">{campaign.title}</p>
                <p className="mt-0.5 line-clamp-1 text-[13px] text-mk-soft">{campaign.line}</p>
                <p className="mt-1 text-[12px] text-mk-soft">
                  Produto: {productName.get(campaign.productId) ?? campaign.productId}
                  {campaign.videos?.length ? ` · ${campaign.videos.length} vídeos` : ""}
                </p>
                <div className="mt-3 flex items-center gap-1">
                  <Link
                    href={`/admin/campanhas?editar=${campaign.id}`}
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-[10px] px-2.5 text-[13px] font-semibold text-cobalt-700 hover:bg-cobalt-50"
                  >
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    Editar
                  </Link>
                  <form action={deleteCampaignAction}>
                    <input type="hidden" name="id" value={campaign.id} />
                    <DeleteButton />
                  </form>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
