import Link from "next/link";
import { Clapperboard, Pencil, Plus } from "lucide-react";
import { PageHeader } from "@/components/admin/PageHeader";
import { ReelForm } from "@/components/admin/ReelForm";
import { DeleteButton, SuccessBanner } from "@/components/admin/FormParts";
import { deleteReelAction } from "@/app/admin/actions";
import { listProducts, listReels } from "@/lib/db";
import { formatDuration } from "@/lib/videos";

export const dynamic = "force-dynamic";

export default async function AdminVideosPage({
  searchParams,
}: {
  searchParams: Promise<{ editar?: string; salvo?: string; excluido?: string; novo?: string }>;
}) {
  const { editar, salvo, excluido, novo } = await searchParams;
  const reels = listReels();
  const products = listProducts();
  const productName = new Map(products.map((product) => [product.id, product.name]));
  const editing = editar ? reels.find((reel) => reel.id === editar) : undefined;
  const showForm = novo === "1" || Boolean(editing);
  const published = new Set(reels.map((reel) => reel.productId));
  const withoutVideo = products.filter((product) => !published.has(product.id));
  const banner = salvo ? "Vídeo salvo. A loja já mostra a atualização." : excluido ? "Vídeo excluído." : undefined;

  return (
    <>
      <PageHeader
        title="Vídeos"
        description="Os vídeos que aparecem no feed, nos cards e nas páginas dos produtos."
        action={
          !showForm ? (
            <Link
              href="/admin/videos?novo=1"
              className="inline-flex min-h-11 items-center gap-2 rounded-[12px] bg-cobalt-700 px-4 text-[14px] font-semibold text-white transition-colors hover:bg-cobalt-800"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Novo vídeo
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
            <h2 className="font-display text-[18px] font-bold text-mk-ink">{editing ? "Editar vídeo" : "Novo vídeo"}</h2>
            <Link href="/admin/videos" className="text-[13px] font-semibold text-mk-soft hover:text-mk-ink">
              Fechar
            </Link>
          </div>
          <ReelForm key={editing?.id ?? "novo"} reel={editing} products={products} />
        </section>
      ) : null}

      {reels.length === 0 ? (
        <div className="mt-6 rounded-[18px] border border-dashed border-mk-line bg-white px-6 py-14 text-center">
          <Clapperboard className="mx-auto h-8 w-8 text-mk-soft" aria-hidden="true" />
          <p className="mt-3 font-display text-[18px] font-bold text-mk-ink">Nenhum vídeo enviado</p>
          <p className="mt-1 text-[14px] text-mk-soft">
            Sem vídeo próprio, o site mostra uma prévia gerada da foto do produto.
          </p>
        </div>
      ) : (
        <ul className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {reels.map((reel) => (
            <li key={reel.id} className="overflow-hidden rounded-[18px] border border-mk-line bg-white">
              <div className="relative aspect-[4/5] bg-cobalt-950">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={reel.poster} alt="" className="h-full w-full object-cover" />
                <span className="absolute bottom-2 right-2 rounded bg-cobalt-950/80 px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-white">
                  {formatDuration(reel.durationSec)}
                </span>
                {!reel.active ? (
                  <span className="absolute left-2 top-2 rounded-full bg-cobalt-950/75 px-2 py-0.5 text-[11px] font-semibold text-white">
                    Pausado
                  </span>
                ) : null}
              </div>
              <div className="p-4">
                <p className="truncate text-[14px] font-semibold text-mk-ink">{productName.get(reel.productId) ?? reel.productId}</p>
                <p className="mt-0.5 text-[12px] text-mk-soft">{reel.active ? "Publicado" : "Pausado"}</p>
                <div className="mt-2 flex items-center gap-1">
                  <Link
                    href={`/admin/videos?editar=${reel.id}`}
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-[10px] px-2.5 text-[13px] font-semibold text-cobalt-700 hover:bg-cobalt-50"
                  >
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    Editar
                  </Link>
                  <form action={deleteReelAction}>
                    <input type="hidden" name="id" value={reel.id} />
                    <DeleteButton label="Remover" />
                  </form>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      {withoutVideo.length > 0 ? (
        <p className="mt-5 rounded-[14px] border border-mk-line bg-white px-4 py-3 text-[13px] leading-5 text-mk-soft">
          <strong className="font-semibold text-mk-ink">{withoutVideo.length} produtos</strong> ainda usam a prévia automática da foto.
          Envie um vídeo para dar mais destaque a eles.
        </p>
      ) : null}
    </>
  );
}
