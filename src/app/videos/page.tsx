import { Suspense } from "react";
import type { Metadata } from "next";
import { VideoExplore } from "@/components/video/VideoExplore";
import { VideosRoute } from "@/components/video/VideosRoute";
import { STORE } from "@/data/store";

export const metadata: Metadata = {
  title: `Explorar | ${STORE.name}`,
  description: "Explore os produtos do Atacado Nardo e Vera em vídeo e monte o pedido direto do vídeo.",
};

export default function VideosPage() {
  return (
    <Suspense fallback={<VideoExplore />}>
      <VideosRoute />
    </Suspense>
  );
}
