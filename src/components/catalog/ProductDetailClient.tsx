"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Heart, MessageCircle, Minus, PackageCheck, Plus, Store, Truck, Wallet } from "lucide-react";
import { useCart } from "@/components/cart/CartProvider";
import { useShopper } from "@/components/shopper/ShopperProvider";
import { ProductGallery } from "@/components/catalog/ProductGallery";
import { useCatalog } from "@/components/catalog/CatalogProvider";
import { Price } from "@/components/ui/Price";
import { TesseraMeter } from "@/components/ui/TesseraMeter";
import type { Product, OpeningHours } from "@/lib/catalog-types";
import { formatBRL } from "@/lib/catalog";
import { saoPauloClock } from "@/lib/hours";

const COLOR_WORDS = new Set(["azul", "preto", "cristal", "champanhe", "grafite", "rosa", "branco", "vermelho", "verde", "pérola", "dourado", "prata", "nude", "lilás"]);
const MAX_QTY = 999;

/** "Cor" quando todas as opções começam por uma cor (como no Mercado Livre); senão o rótulo neutro. */
function variantLabel(variants: string[]): string {
  return variants.every((v) => COLOR_WORDS.has(v.split(" ")[0].toLowerCase())) ? "Cor" : "Opção";
}

/** Retirada de hoje ou de amanhã pelo relógio de Aparecida; null até montar, para o HTML estático não mentir. */
function usePickupDay(hours: OpeningHours[]): "hoje" | "amanhã" | null {
  const [day, setDay] = useState<"hoje" | "amanhã" | null>(null);
  useEffect(() => {
    const { day: weekday, hour } = saoPauloClock(new Date());
    setDay(hour < (hours[weekday]?.close ?? 17) ? "hoje" : "amanhã");
  }, [hours]);
  return day;
}

const unitsText = (n: number) => `${n} ${n === 1 ? "unidade" : "unidades"}`;

export function ProductDetailClient({ product }: { product: Product }) {
  const router = useRouter();
  const { addItem, closeCart, subtotal, hydrated } = useCart();
  const { saved, toggleSaved } = useShopper();
  const { store, hours, delivery, payments, categoryBySlug, productMedia, productQuestionUrl } = useCatalog();
  const pickupDay = usePickupDay(hours);
  const [variant, setVariant] = useState(product.variants[0] ?? "Padrão");
  const [quantity, setQuantity] = useState(1);
  const [draft, setDraft] = useState<string | null>(null);

  const category = categoryBySlug(product.categorySlug);
  const parentCategory = category?.parentSlug ? categoryBySlug(category.parentSlug) : undefined;
  const isSaved = saved.includes(product.id);
  const lineTotal = product.price * quantity;
  const projected = (hydrated ? subtotal : 0) + lineTotal;
  const missing = Math.max(0, store.wholesaleMinOrder - projected);
  const questionUrl = productQuestionUrl(product.name, product.sku);
  const packs = [5, 10, 20];
  const hasChoice = product.variants.length > 1;

  const setQty = (n: number) => setQuantity(Math.min(MAX_QTY, Math.max(1, n)));
  const addToOrder = () => addItem(product, variant, quantity);
  const buyNow = () => {
    addItem(product, variant, quantity);
    // addItem abre a gaveta; aqui o comprador vai direto ao fechamento.
    closeCart();
    router.push("/checkout");
  };

  return (
    <>
      <section
        aria-label={product.name}
        className="premium-detail lg:grid lg:grid-cols-[1.2fr_1fr] lg:gap-10"
      >
        <ProductGallery media={productMedia(product)} productName={product.name} />

        <div className="flex flex-col gap-5 px-4 pb-6 pt-4 sm:px-0 sm:pb-0 lg:self-start lg:p-5">
          <div>
            <p className="tabular-nums flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-mk-soft">
              {product.badge === "Mais Vendido" ? (
                <span className="rounded-[3px] bg-mk-hot px-1.5 py-0.5 text-[11px] font-bold uppercase leading-4 text-white">
                  Mais vendido
                </span>
              ) : product.badge === "Novidade" ? (
                <span className="font-semibold text-mk-ink">Novidade</span>
              ) : null}
              <span>
                {category ? `${parentCategory ? `${parentCategory.name} · ` : ""}${category.name} · ` : ""}SKU {product.sku}
              </span>
            </p>
            <div className="mt-1.5 flex items-start gap-2">
              <h1 className="min-w-0 flex-1 break-words font-display text-[26px] font-bold leading-[1.06] tracking-tight text-mk-ink lg:text-[36px]">
                {product.name}
              </h1>
              <button
                type="button"
                onClick={() => toggleSaved(product.id)}
                aria-pressed={isSaved}
                aria-label={isSaved ? "Remover da minha lista" : "Salvar na minha lista"}
                className="-mr-2 -mt-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-cobalt-700 transition-colors hover:bg-mk-action-tint"
              >
                <Heart className={`h-[22px] w-[22px] ${isSaved ? "fill-cobalt-700" : ""}`} aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="order-first lg:order-none">
            <Price value={product.price} compareAt={product.compareAtPrice} size="lg" />
            <p className="mt-1.5 text-[14px] text-mk-soft">
              Preço por {product.unitLabel}
              {product.minSuggestedQty && product.minSuggestedQty > 1 ? `, compra sugerida a partir de ${product.minSuggestedQty} un.` : ""}
            </p>
          </div>

          {hasChoice ? (
            <fieldset>
              <legend className="text-[14px] text-mk-ink">
                {variantLabel(product.variants)}: <span className="font-semibold">{variant}</span>
              </legend>
              <div className="mt-2 flex flex-wrap gap-2">
                {product.variants.map((v) => (
                  <button
                    key={v}
                    type="button"
                    aria-pressed={v === variant}
                    onClick={() => setVariant(v)}
                    className="min-h-11 rounded-[4px] border border-mk-soft/50 bg-white px-3 text-[14px] font-medium text-mk-ink transition-colors hover:border-cobalt-700 aria-pressed:border-cobalt-700 aria-pressed:text-cobalt-700 aria-pressed:shadow-[inset_0_0_0_1px_var(--color-cobalt-700)]"
                  >
                    {v}
                  </button>
                ))}
              </div>
            </fieldset>
          ) : (
            <p className="text-[14px] text-mk-ink">
              Opção: <span className="font-semibold">{variant}</span>
            </p>
          )}

          <div>
            <p id="qtd-label" className="text-[14px] text-mk-ink">
              Quantidade: <span className="tabular-nums font-semibold">{unitsText(quantity)}</span>
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <div role="group" aria-labelledby="qtd-label" className="inline-flex items-stretch rounded-[4px] border border-mk-soft/50 bg-white">
                <button
                  type="button"
                  onClick={() => setQty(quantity - 1)}
                  disabled={quantity <= 1}
                  aria-label="Diminuir quantidade"
                  className="flex h-11 w-11 items-center justify-center rounded-l-[4px] text-cobalt-700 transition-colors hover:bg-mk-action-tint disabled:text-mk-soft/50 disabled:hover:bg-transparent"
                >
                  <Minus className="h-4 w-4" aria-hidden="true" />
                </button>
                <input
                  type="text"
                  inputMode="numeric"
                  aria-label="Quantidade"
                  value={draft ?? String(quantity)}
                  onChange={(e) => {
                    const digits = e.target.value.replace(/\D/g, "").slice(0, 3);
                    setDraft(digits);
                    if (Number(digits) > 0) setQty(Number(digits));
                  }}
                  onBlur={() => setDraft(null)}
                  className="tabular-nums h-11 w-12 border-x border-mk-line bg-white text-center text-[16px] font-semibold text-mk-ink focus:outline-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-cobalt-700"
                />
                <button
                  type="button"
                  onClick={() => setQty(quantity + 1)}
                  disabled={quantity >= MAX_QTY}
                  aria-label="Aumentar quantidade"
                  className="flex h-11 w-11 items-center justify-center rounded-r-[4px] text-cobalt-700 transition-colors hover:bg-mk-action-tint disabled:text-mk-soft/50"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
              {packs.map((pack) => (
                <button
                  key={pack}
                  type="button"
                  aria-pressed={quantity === pack}
                  onClick={() => {
                    setDraft(null);
                    setQty(pack);
                  }}
                  aria-label={`${pack} unidades`}
                  className="tabular-nums h-11 rounded-[4px] bg-mk-action-tint px-3 text-[14px] font-semibold text-cobalt-700 transition-colors hover:bg-cobalt-100 aria-pressed:bg-cobalt-700 aria-pressed:text-white"
                >
                  {pack} un.
                </button>
              ))}
            </div>
          </div>

          <ul className="space-y-3 text-[14px] leading-5">
            <li className="flex gap-3">
              <Store className="mt-px h-5 w-5 shrink-0 text-mk-deal" aria-hidden="true" />
              <div>
                <p className="font-semibold text-mk-deal">
                  {pickupDay ? `Retire ${pickupDay} na loja em Aparecida` : "Retire na loja em Aparecida"}
                </p>
                <p className="text-[13px] text-mk-soft">{store.addressShort}</p>
              </div>
            </li>
            <li className="flex gap-3">
              <Truck className="mt-px h-5 w-5 shrink-0 text-mk-deal" aria-hidden="true" />
              <div>
                <p className="font-semibold text-mk-deal">Delivery em {delivery.cities.join(" e ")}</p>
                <p className="text-[13px] text-mk-soft">{delivery.shippingNote}</p>
              </div>
            </li>
            <li className="flex gap-3">
              <PackageCheck className="mt-px h-5 w-5 shrink-0 text-mk-soft" aria-hidden="true" />
              <div>
                <p className="font-semibold text-mk-ink">{product.inStock ? "Estoque disponível" : "Sem estoque no momento"}</p>
                <p className="text-[13px] text-mk-soft">
                  {product.inStock ? "Quantidade confirmada pela loja no WhatsApp" : "Pergunte a reposição no WhatsApp"}
                </p>
              </div>
            </li>
            <li className="flex gap-3">
              <Wallet className="mt-px h-5 w-5 shrink-0 text-mk-soft" aria-hidden="true" />
              <div>
                <p className="font-semibold text-mk-ink">{payments.online ? "Pague online ou combine com a loja" : "Pix, cartão ou dinheiro"}</p>
                <p className="text-[13px] text-mk-soft">
                  {payments.online
                    ? "Pix, cartão ou boleto pelo Mercado Pago no checkout, ou combinado com a equipe"
                    : "Pagamento combinado com a loja, sem cobrança online"}
                </p>
              </div>
            </li>
          </ul>

          <div className="hidden flex-col gap-2 lg:flex">
            <button
              type="button"
              onClick={buyNow}
              disabled={!product.inStock}
              className="flex h-12 items-center justify-center rounded-[4px] bg-cobalt-700 px-4 text-[15px] font-semibold text-white transition-colors enabled:hover:bg-cobalt-800 enabled:active:bg-cobalt-900 disabled:cursor-not-allowed disabled:bg-mk-soft"
            >
              {product.inStock ? "Comprar agora" : "Sem estoque no momento"}
            </button>
            <button
              type="button"
              onClick={addToOrder}
              hidden={!product.inStock}
              className="flex h-12 items-center justify-center rounded-[4px] bg-mk-action-tint px-4 text-[15px] font-semibold text-cobalt-700 transition-colors hover:bg-cobalt-100 active:bg-cobalt-200 [&[hidden]]:hidden"
            >
              Adicionar ao pedido
            </button>
          </div>

          <div className="rounded-[4px] bg-mk-ground/50 p-3">
            <p className="tabular-nums mb-2 text-[13px] leading-[18px] text-mk-soft">
              Com {quantity} un. seu pedido vai a <strong className="font-semibold text-mk-ink">{formatBRL(projected)}</strong>
              {missing > 0 ? `. Faltam ${formatBRL(missing)} para o mínimo de ${formatBRL(store.wholesaleMinOrder)}.` : ", acima do mínimo de atacado."}
            </p>
            <TesseraMeter subtotal={projected} size="sm" showLabel={false} />
          </div>

          <a
            href={questionUrl}
            target="_blank"
            rel="noreferrer"
            className="-my-2 hidden min-h-11 items-center gap-2 self-start text-[14px] font-semibold text-whatsapp hover:underline lg:inline-flex"
          >
            <MessageCircle className="h-[18px] w-[18px]" aria-hidden="true" />
            Perguntar no WhatsApp
          </a>
        </div>
      </section>

      <ProductDetails product={product} categoryName={category?.name} />

      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-mk-line bg-white px-3 pb-[calc(0.5rem+env(safe-area-inset-bottom))] pt-2 lg:hidden">
        <div className="mx-auto flex max-w-lg gap-2">
          <a
            href={questionUrl}
            target="_blank"
            rel="noreferrer"
            aria-label="Perguntar no WhatsApp"
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[4px] bg-whatsapp text-white transition-colors hover:bg-whatsapp-dark"
          >
            <MessageCircle className="h-6 w-6" aria-hidden="true" />
          </a>
          <button
            type="button"
            onClick={addToOrder}
            hidden={!product.inStock}
            className="flex h-12 min-w-0 flex-1 flex-col [&[hidden]]:hidden items-center justify-center rounded-[4px] bg-mk-action-tint px-2 text-cobalt-700 transition-colors active:bg-cobalt-200"
          >
            <span className="text-[14px] font-semibold leading-tight">Adicionar ao pedido</span>
            <span className="tabular-nums truncate text-[12px] leading-tight">
              {quantity} un. · {formatBRL(lineTotal)}
            </span>
          </button>
          <button
            type="button"
            onClick={buyNow}
            disabled={!product.inStock}
            className="flex h-12 min-w-0 flex-1 items-center justify-center rounded-[4px] bg-cobalt-700 px-2 text-[15px] font-semibold text-white transition-colors enabled:active:bg-cobalt-900 disabled:bg-mk-soft"
          >
            {product.inStock ? "Comprar agora" : "Sem estoque no momento"}
          </button>
        </div>
      </div>
    </>
  );
}

function ProductDetails({ product, categoryName }: { product: Product; categoryName?: string }) {
  const { store, delivery } = useCatalog();
  const rows: Array<[string, string]> = [
    ["Categoria", categoryName ?? "Outros"],
    ["Código (SKU)", product.sku],
    ["Unidade de venda", product.unitLabel.charAt(0).toUpperCase() + product.unitLabel.slice(1)],
    ["Compra sugerida", `A partir de ${product.minSuggestedQty ?? 1} un.`],
    ["Opções", product.variants.join(", ")],
    ["Estoque", product.inStock ? "Disponível na loja" : "Sem estoque no momento"],
    ["Retirada", `Na loja em ${store.city}, todos os dias`],
    ["Entrega", `Delivery em ${delivery.cities.join(" e ")}`],
  ];
  const half = Math.ceil(rows.length / 2);

  return (
    <section className="mt-3 bg-white px-4 py-6 shadow-[0_1px_2px_rgb(0_0_0/0.12)] sm:rounded-[6px] sm:px-6 lg:px-8 lg:py-8">
      <h2 className="text-[20px] font-semibold leading-7 text-mk-ink">Descrição</h2>
      <p className="mt-3 max-w-[70ch] whitespace-pre-line text-[16px] leading-relaxed text-mk-soft">{product.description}</p>
      <h3 className="mt-6 text-[16px] font-semibold text-mk-ink">O que você precisa saber</h3>
      <ul className="mt-2 max-w-[70ch] list-disc space-y-1.5 pl-5 text-[15px] leading-relaxed text-mk-ink marker:text-mk-soft">
        {product.specs.map((spec) => (
          <li key={spec}>{spec}</li>
        ))}
      </ul>

      <h2 className="mt-8 border-t border-mk-line pt-8 text-[20px] font-semibold leading-7 text-mk-ink">Características</h2>
      <div className="mt-4 grid gap-x-6 gap-y-0 lg:grid-cols-2">
        {[rows.slice(0, half), rows.slice(half)].map((group, g) => (
          <table key={g} className="w-full border-collapse text-[14px]">
            <tbody>
              {group.map(([label, value]) => (
                <tr key={label} className="odd:bg-mk-ground/60 even:bg-white">
                  <th scope="row" className="w-[42%] px-4 py-3 text-left align-top font-semibold text-mk-ink">
                    {label}
                  </th>
                  <td className="px-4 py-3 align-top text-mk-ink">{value}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ))}
      </div>
    </section>
  );
}
