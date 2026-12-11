import Link from "next/link";
import { MessageCircle, PlayCircle, Store, Truck } from "lucide-react";
import { SHELL } from "@/components/layout/shell";
import { StoreStatus } from "@/components/ui/StoreStatus";
import { ShoppableVideo } from "@/components/video/ShoppableVideo";
import { STORE } from "@/data/store";
import { getProductById } from "@/lib/catalog";
import { getFeedVideos } from "@/lib/videos";

/** Quantos vídeos sobem para a vitrine do topo; a prateleira de vídeos continua a partir daqui. */
export const HERO_VIDEO_COUNT = 6;

const FACTS = [
  { icon: Store, text: "Retirada na loja 7 dias por semana" },
  { icon: Truck, text: "Delivery em Aparecida e Guaratinguetá" },
  { icon: MessageCircle, text: `Pedido mínimo de R$ ${STORE.wholesaleMinOrder}, fechado no WhatsApp` },
];

/**
 * Abertura da loja em vídeo: o cliente chega dos Reels e encontra a mesma linguagem,
 * com preço e "Adicionar" em cima de cada vídeo.
 */
export function VideoHero() {
  const items = getFeedVideos()
    .slice(0, HERO_VIDEO_COUNT)
    .flatMap((video) => {
      const product = getProductById(video.productId);
      return product ? [{ video, product }] : [];
    });

  return (
    <section aria-labelledby="vitrine-titulo" className="nv-field overflow-hidden">
      <div className={`${SHELL} grid gap-5 pb-6 pt-5 sm:pb-8 sm:pt-7 lg:grid-cols-12 lg:items-center lg:gap-8 lg:py-10`}>
        <div className="lg:col-span-5">
          <h1
            id="vitrine-titulo"
            className="font-display text-[1.85rem] font-extrabold leading-[1.02] text-white sm:text-[2.4rem] lg:text-[3.1rem]"
          >
            Veja rodando. <span className="text-gold-300">Peça no atacado.</span>
          </h1>
          <p className="mt-2 max-w-[34rem] text-[15px] leading-relaxed text-cobalt-100 sm:mt-3 sm:text-[17px] lg:mt-4">
            Preço de atacado na tela de cada vídeo.
            <span className="hidden sm:inline"> Toque em Adicionar e o pedido vai montando enquanto você assiste.</span>
          </p>

          <div className="mt-6 hidden flex-wrap items-center gap-3 lg:flex">
            <Link
              href="/videos"
              className="inline-flex h-[52px] items-center gap-2 rounded-tile bg-gold-500 px-7 text-[16px] font-bold text-cobalt-950 shadow-[inset_0_1px_0_rgb(255_255_255/0.35)] transition-colors hover:bg-gold-300"
            >
              <PlayCircle className="h-5 w-5" aria-hidden="true" />
              Assistir todos os vídeos
            </Link>
            <Link
              href="/catalogo"
              className="inline-flex h-[52px] items-center rounded-tile border border-white/30 px-6 text-[16px] font-semibold text-white transition-colors hover:border-white hover:bg-white/10"
            >
              Ver catálogo
            </Link>
          </div>

          <ul className="mt-7 hidden flex-col gap-2.5 text-[14px] text-cobalt-100 lg:flex">
            {FACTS.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-center gap-2.5">
                <Icon className="h-[18px] w-[18px] shrink-0 text-gold-300" aria-hidden="true" />
                {text}
              </li>
            ))}
            <li className="pl-[1px] text-[14px]">
              <StoreStatus />
            </li>
          </ul>
        </div>

        {/* Uma lista só: no celular rola de lado como os Reels; no desktop vira três lado a lado, o do meio em destaque. */}
        <ul
          aria-label="Vídeos em destaque"
          className="nv-shelf-track -mx-2.5 flex snap-x snap-mandatory scroll-px-2.5 gap-2.5 overflow-x-auto px-2.5 sm:-mx-5 sm:scroll-px-5 sm:px-5 lg:col-span-7 lg:mx-0 lg:grid lg:grid-cols-[1fr_1.18fr_1fr] lg:items-center lg:gap-4 lg:overflow-visible lg:px-0"
        >
          {items.map(({ video, product }, i) => (
            <li
              key={video.id}
              className="w-[58vw] max-w-[15.5rem] shrink-0 snap-start sm:w-[13.5rem] lg:w-auto lg:max-w-none lg:[&:nth-child(n+4)]:hidden"
            >
              <ShoppableVideo
                video={video}
                product={product}
                size="hero"
                priority={i === 0}
                className={i === 1 ? "lg:shadow-[0_24px_48px_-24px_rgb(0_0_0/0.7)] lg:ring-1 lg:ring-gold-300/60" : ""}
              />
            </li>
          ))}
        </ul>

        <div className="flex items-center justify-between gap-3 lg:hidden">
          <Link
            href="/videos"
            className="inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-tile bg-gold-500 px-4 text-[15px] font-bold text-cobalt-950 shadow-[inset_0_1px_0_rgb(255_255_255/0.35)] transition-colors hover:bg-gold-300 sm:flex-none sm:px-7"
          >
            <PlayCircle className="h-5 w-5" aria-hidden="true" />
            Assistir todos os vídeos
          </Link>
          <p className="hidden text-[13px] sm:block">
            <StoreStatus />
          </p>
        </div>
      </div>
    </section>
  );
}
