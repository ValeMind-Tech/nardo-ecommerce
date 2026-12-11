"use client";

import { useSearchParams } from "next/navigation";
import { VideoExplore } from "@/components/video/VideoExplore";
import { VideoFeed } from "@/components/video/VideoFeed";

/** Sem ?v= mostra a grade Explorar (filtrada por ?c=); com ?v= abre o tocador vertical naquele vídeo. */
export function VideosRoute() {
  const params = useSearchParams();
  return params.get("v") ? <VideoFeed /> : <VideoExplore category={params.get("c") ?? ""} />;
}
