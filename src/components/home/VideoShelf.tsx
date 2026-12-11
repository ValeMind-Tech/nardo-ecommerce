import { PanelCarousel } from "@/components/home/PanelCarousel";
import { HERO_VIDEO_COUNT } from "@/components/home/VideoHero";
import { ShoppableVideo } from "@/components/video/ShoppableVideo";
import { getProductById } from "@/lib/catalog";
import { getFeedVideos } from "@/lib/videos";

/**
 * Continua a vitrine do topo. No desktop o topo mostra três vídeos; no celular, HERO_VIDEO_COUNT.
 * Os que o celular já viu no topo ficam só no desktop, para não repetir.
 */
const SKIP = 3;

export function VideoShelf() {
  const items = getFeedVideos()
    .slice(SKIP)
    .flatMap((video) => {
      const product = getProductById(video.productId);
      return product ? [{ video, product }] : [];
    });

  return (
    <PanelCarousel
      title="Mais vídeos da loja"
      reason="Toque no vídeo para ver em tela cheia, ou adicione direto daqui"
      href="/videos"
      linkLabel="Ver todos"
      itemCount={items.length}
    >
      {items.map(({ video, product }, i) => (
        <li
          key={video.id}
          className={`${i < HERO_VIDEO_COUNT - SKIP ? "hidden lg:block" : ""} w-[calc((100cqw-12px)/1.85)] shrink-0 snap-start sm:w-[calc((100cqw-48px)/4.3)] lg:w-[calc((100cqw-60px)/6)]`}
        >
          <ShoppableVideo video={video} product={product} />
        </li>
      ))}
    </PanelCarousel>
  );
}
