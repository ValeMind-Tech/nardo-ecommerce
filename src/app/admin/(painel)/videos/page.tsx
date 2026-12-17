import Link from "next/link";
import { Clapperboard, Pencil, Plus, Video } from "lucide-react";
import { PageHeader } from "@/components/admin/PageHeader";
import { ReelForm } from "@/components/admin/ReelForm";
import { DeleteButton, SuccessBanner } from "@/components/admin/FormParts";
import { deleteReelAction } from "@/app/admin/actions";
import { listProducts, listReels } from "@/lib/db";
import { formatDuration } from "@/lib/videos";
import { requireAdmin } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function AdminVideosPage({
  searchParams,
}: {
  searchParams: Promise<{ editar?: string; salvo?: string; excluido?: string; novo?: string }>;
}) {
  await requireAdmin();
  const { editar, salvo, excluido, novo } = await searchParams;
  const reels = listReels();
  const products = listProducts();
  const productById = new Map(products.map((product) => [product.id, product]));
  const editing = editar ? reels.find((reel) => reel.id === editar) : undefined;
  const showForm = novo === "1" || Boolean(editing);
  const withVideo = [...new Set(reels.map((reel) => reel.productId))];
  const withoutVideo = products.filter((product) => !withVideo.includes(product.id));
  const publishedCount = reels.filter((reel) => reel.active).length;
  const pausedCount = reels.length - publishedCount;
  const banner = salvo ? "Vídeo salvo. A loja já mostra a atualização." : excluido ? "Vídeo excluído." : undefined;

  return (
    <>
      <PageHeader
        title="Vídeos"
        description="Envie os vídeos em três passos. Eles aparecem no feed Explorar, nos cards e nas páginas dos produtos."
        action={
          !showForm ? (
            <Link
              href="/admin/videos?novo=1"
              className="inline-flex min-h-11 items-center gap-2 rounded-[12px] bg-cobalt-700 px-4 text-[14px] font-semibold text-white transition-colors hover:bg-cobalt-800"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Novo vídeo
            </Link>
          ) : undefined
        }
      />

      <div className="mt-4">
        <SuccessBanner message={banner} />
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        {[
          { label: "Vídeos publicados", value: publishedCount },
          { label: "Vídeos pausados", value: pausedCount },
          { label: "Produtos sem vídeo", value: withoutVideo.length },
        ].map((stat) => (
          <div key={stat.label} className="rounded-[14px] border border-mk-line bg-white px-4 py-3">
            <p className="tabular-nums font-display text-[22px] font-bold leading-none text-mk-ink">{stat.value}</p>
            <p className="mt-1 text-[12px] font-medium text-mk-soft">{stat.label}</p>
          </div>
        ))}
      </div>

      {showForm ? (
        <section className="mt-5 rounded-[18px] border border-mk-line bg-white p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-[18px] font-bold text-mk-ink">{editing ? "Editar vídeo" : "Novo vídeo"}</h2>
              <p className="mt-0.5 text-[13px] text-mk-soft">
                {editing
                  ? "Troque o vídeo, a capa ou o produto e salve. O que não mudar continua igual."
                  : "Escolha o produto, envie o vídeo e confira a capa antes de publicar."}
              </p>
            </div>
            <Link href="/admin/videos" className="shrink-0 text-[13px] font-semibold text-mk-soft hover:text-mk-ink">
              Fechar
            </Link>
          </div>
          <ReelForm key={editing?.id ?? "novo"} reel={editing} products={products} withVideo={withVideo} />
        </section>
      ) : null}

      {reels.length === 0 ? (
        <div className="mt-5 rounded-[18px] border border-dashed border-mk-line bg-white px-6 py-14 text-center">
          <Clapperboard className="mx-auto h-8 w-8 text-mk-soft" aria-hidden="true" />
          <p className="mt-3 font-display text-[18px] font-bold text-mk-ink">Nenhum vídeo enviado</p>
          <p className="mx-auto mt-1 max-w-md text-[14px] leading-5 text-mk-soft">
            Sem vídeo próprio, o site mostra uma prévia gerada com a foto do produto. Envie o primeiro em poucos passos.
          </p>
          {!showForm ? (
            <Link
              href="/admin/videos?novo=1"
              className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-[12px] bg-cobalt-700 px-4 text-[14px] font-semibold text-white transition-colors hover:bg-cobalt-800"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Enviar primeiro vídeo
            </Link>
          ) : null}
        </div>
      ) : (
        <ul className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {reels.map((reel) => {
            const product = productById.get(reel.productId);
            return (
              <li key={reel.id} className="flex flex-col overflow-hidden rounded-[18px] border border-mk-line bg-white">
                <div className="relative aspect-[4/5] bg-cobalt-950">
                  <video
                    src={reel.src}
                    poster={reel.poster}
                    controls
                    muted
                    playsInline
                    preload="none"
                    className="h-full w-full object-cover"
                  />
                  <span className="tabular-nums pointer-events-none absolute bottom-2 right-2 rounded bg-cobalt-950/80 px-1.5 py-0.5 text-[11px] font-semibold text-white">
                    {formatDuration(reel.durationSec)}
                  </span>
                  <span
                    className={`pointer-events-none absolute left-2 top-2 inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                      reel.active ? "bg-mk-deal text-white" : "bg-cobalt-950/80 text-white"
                    }`}
                  >
                    <span className={`h-1.5 w-1.5 rounded-full ${reel.active ? "bg-white" : "bg-white/60"}`} aria-hidden="true" />
                    {reel.active ? "Publicado" : "Pausado"}
                  </span>
                </div>
                <div className="flex flex-1 flex-col p-4">
                  <p className="line-clamp-2 text-[14px] font-semibold leading-[18px] text-mk-ink">
                    {product?.name ?? reel.productId}
                  </p>
                  <p className="mt-1 text-[12px] text-mk-soft">
                    {product ? `${product.sku} · ` : ""}
                    {formatDuration(reel.durationSec)} de vídeo
                  </p>
                  <div className="mt-auto flex items-center gap-1 pt-3">
                    <Link
                      href={`/admin/videos?editar=${reel.id}`}
                      className="inline-flex min-h-9 items-center gap-1.5 rounded-[10px] px-2.5 text-[13px] font-semibold text-cobalt-700 hover:bg-cobalt-50"
                    >
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      Editar
                    </Link>
                    {product ? (
                      <Link
                        href={`/produto/${product.slug}`}
                        target="_blank"
                        className="inline-flex min-h-9 items-center gap-1.5 rounded-[10px] px-2.5 text-[13px] font-semibold text-mk-soft hover:bg-[#f2f5fb] hover:text-mk-ink"
                      >
                        <Video className="h-3.5 w-3.5" aria-hidden="true" />
                        Ver na loja
                      </Link>
                    ) : null}
                    <form action={deleteReelAction} className="ml-auto">
                      <input type="hidden" name="id" value={reel.id} />
                      <DeleteButton label="Remover" />
                    </form>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {withoutVideo.length > 0 ? (
        <div className="mt-5 flex flex-col gap-3 rounded-[16px] border border-mk-line bg-white px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-[13px] leading-5 text-mk-soft">
            <strong className="font-semibold text-mk-ink">
              {withoutVideo.length} {withoutVideo.length === 1 ? "produto ainda usa" : "produtos ainda usam"}
            </strong>{" "}
            a prévia automática da foto. Envie um vídeo para dar mais destaque a eles.
          </p>
          {!showForm ? (
            <Link
              href="/admin/videos?novo=1"
              className="inline-flex min-h-10 shrink-0 items-center justify-center gap-2 rounded-[10px] bg-mk-action-tint px-3 text-[13px] font-semibold text-cobalt-700 transition-colors hover:bg-cobalt-100"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Enviar vídeo
            </Link>
          ) : null}
        </div>
      ) : null}
    </>
  );
}
