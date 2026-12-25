"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Pause, Play } from "lucide-react";
import { useCart } from "@/components/cart/CartProvider";
import { useCatalog } from "@/components/catalog/CatalogProvider";
import { SHELL } from "@/components/layout/shell";
import type { Campaign } from "@/lib/catalog-types";
import { formatBRL } from "@/lib/catalog";
import { withBasePath } from "@/lib/assets";
import { VideoShelf } from "./VideoShelf";

/** Sem campanha não há destaque. Fica fora do componente com efeitos para a troca entre zero e uma não quebrar a página. */
export function VideoHero({ campaigns }: { campaigns: Campaign[] }) {
  return campaigns.length > 0 ? <VideoHeroDeck campaigns={campaigns} /> : null;
}

function VideoHeroDeck({ campaigns }: { campaigns: Campaign[] }) {
  const [index, setIndex] = useState(0);
  const [auto, setAuto] = useState(true);
  const [visible, setVisible] = useState(false);
  const [revision, restart] = useState(0);
  const root = useRef<HTMLElement>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const { isOpen } = useCart();
  const { productById } = useCatalog();
  const campaign = campaigns[index % campaigns.length];
  const product = productById(campaign.productId);

  function move(step: number) {
    setIndex(i => (i + step + campaigns.length) % campaigns.length);
  }

  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.intersectionRatio >= 0.35), { threshold: 0.35 });
    observer.observe(root.current!);
    const resume = () => restart(n => n + 1);
    document.addEventListener("visibilitychange", resume);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", resume);
    };
  }, []);

  useEffect(() => {
    if (!auto || !visible || isOpen || document.hidden) return;
    const timer = window.setInterval(() => {
      if (!root.current?.querySelector(".mare-deck :focus-visible") && !touch.current) move(1);
    }, 8000);
    return () => window.clearInterval(timer);
  }, [auto, visible, isOpen, index, revision]);

  return (
    <section ref={root} aria-label="Destaques rotativos" className={SHELL}
      onPointerDown={() => restart(n => n + 1)}>
      <div key={index} className={`mare-deck ${campaign.videos ? "with-clips" : ""}`}>
        {product && (
          <div className={`campaign ${campaign.photo}`}
            onTouchStart={e => { touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY }; }}
            onTouchCancel={() => { touch.current = null; }}
            onTouchEnd={e => {
              const start = touch.current;
              touch.current = null;
              if (!start) return;
              const dx = e.changedTouches[0].clientX - start.x;
              const dy = e.changedTouches[0].clientY - start.y;
              if (Math.abs(dx) > Math.max(45, Math.abs(dy) * 1.3)) move(dx < 0 ? 1 : -1);
            }}>
            <img src={withBasePath(campaign.photo)} alt={product.name} fetchPriority="high" draggable={false} />
            <div className="campaign-copy">
              <h1 className="font-display">{campaign.title}</h1>
              <p>{campaign.line}</p>
              <div className="campaign-offer">
                <Link href={`/produto/${product.slug}`}>Ver por {formatBRL(product.price)} <ArrowRight size={18} /></Link>
              </div>
            </div>
          </div>
        )}
        {campaign.videos && <VideoShelf ids={campaign.videos} />}
      </div>
      <div className="mare-controls rotation">
        <button aria-label="Destaque anterior" onClick={() => move(-1)}><ArrowLeft /></button>
        {campaigns.map((c, i) => <button className="mare-dot" key={c.id} aria-label={c.title} aria-pressed={i === index} onClick={() => setIndex(i)} />)}
        <button aria-label="Próximo destaque" onClick={() => move(1)}><ArrowRight /></button>
        <button aria-label={auto ? "Pausar rotação" : "Iniciar rotação"} onClick={() => setAuto(!auto)}>{auto ? <Pause /> : <Play />}</button>
      </div>
    </section>
  );
}
