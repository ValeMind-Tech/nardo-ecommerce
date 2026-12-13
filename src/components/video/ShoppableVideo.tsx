"use client";

import Link from "next/link";
import { Heart, Plus } from "lucide-react";
import { useCart } from "@/components/cart/CartProvider";
import { useShopper } from "@/components/shopper/ShopperProvider";
import { InlineVideo } from "@/components/video/InlineVideo";
import type { Product } from "@/data/products";
import type { ProductVideo } from "@/data/videos";
import { formatBRL } from "@/lib/catalog";

export function ShoppableVideo({ video, product, gate }: { video: ProductVideo; product: Product; gate: boolean }) {
  const { addItem } = useCart();
  const { saved, toggleSaved } = useShopper();
  const liked = saved.includes(product.id);
  return (
    <div className="mare-clip">
      <InlineVideo video={video} gate={gate} sizes="(min-width: 1024px) 230px, 55vw" className="absolute inset-0" />
      <Link href={`/videos?v=${video.id}`} aria-label={`Assistir vídeo de ${product.name}`}>
        <span className="line-clamp-2">{product.name}</span>
        <strong>{formatBRL(product.price)}</strong>
      </Link>
      <button className="mare-save" aria-pressed={liked} aria-label={`Salvar ${product.name}`} onClick={() => toggleSaved(product.id)}>
        <Heart size={18} fill={liked ? "currentColor" : "none"} />
      </button>
      <button className="mare-add" onClick={() => addItem(product, product.variants[0] ?? "Padrão", 1)} aria-label={`Adicionar ${product.name} ao pedido`}>
        <Plus size={18} /><span>Adicionar</span>
      </button>
    </div>
  );
}
