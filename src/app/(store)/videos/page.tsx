import { Suspense } from "react";
import type { Metadata } from "next";
import { VideoExplore } from "@/components/video/VideoExplore";
import { VideosRoute } from "@/components/video/VideosRoute";
import { getCatalog } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const { store } = getCatalog();
  return {
    title: `Explorar | ${store.name}`,
    description: "Explore os produtos do Atacado Nardo e Vera em vídeo e monte o pedido direto do vídeo.",
  };
}

export default function VideosPage() {
  return (
    <Suspense fallback={<VideoExplore />}>
      <VideosRoute />
    </Suspense>
  );
}
