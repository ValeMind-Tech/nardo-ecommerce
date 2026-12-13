"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Pause, Play } from "lucide-react";
import { useCart } from "@/components/cart/CartProvider";
import { SHELL } from "@/components/layout/shell";
import { formatBRL, getProductById } from "@/lib/catalog";
import { withBasePath } from "@/lib/assets";
import { VideoShelf } from "./VideoShelf";

const campaigns = [
  { id: "nv-016", photo: "copos", title: "Dupla térmica.", line: "Dois copos de 1,2 L com alça e canudo", videos: ["nv-004", "nv-010", "nv-006", "nv-005", "nv-002", "nv-007"] },
  { id: "nv-010", photo: "audio", title: "Som sem fio.", line: "Headphone + fone TWS recarregável" },
  { id: "nv-004", photo: "perfume", title: "Perfume árabe.", line: "Eau de parfum Luxo · 100 ml", videos: ["nv-010", "nv-008", "nv-006", "nv-003", "nv-009", "nv-001"] },
  { id: "nv-006", photo: "make", title: "Tons de rosa.", line: "Gloss, blush, paleta e pincéis" },
];

export function VideoHero() {
  const [index, setIndex] = useState(0);
  const [auto, setAuto] = useState(true);
  const [visible, setVisible] = useState(false);
  const [revision, restart] = useState(0);
  const root = useRef<HTMLElement>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const { isOpen } = useCart();
  const campaign = campaigns[index];
  const product = getProductById(campaign.id);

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
            <img src={withBasePath(`/campaigns/${campaign.photo}.webp`)} alt={product.name} fetchPriority="high" draggable={false} />
            <div className="campaign-copy">
              <h1 className="font-display">{campaign.title}</h1>
              <p>{campaign.line}</p>
              <div className="campaign-offer">
                <div><strong>{formatBRL(product.price)}</strong>
                  {product.compareAtPrice && <s>{formatBRL(product.compareAtPrice)}</s>}
                </div>
                <Link href={`/produto/${product.slug}`}><Play size={14} fill="currentColor" /> Ver produto</Link>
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
