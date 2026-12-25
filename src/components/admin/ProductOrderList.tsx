"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { ArrowDown, ArrowUp, GripVertical, Pencil } from "lucide-react";
import { DeleteButton } from "@/components/admin/FormParts";
import { deleteProductAction, duplicateProductAction, reorderProductsAction } from "@/app/admin/actions";
import type { Product } from "@/lib/catalog-types";
import { formatBRL } from "@/lib/catalog";
import { discountPct } from "@/lib/recommend";

type SaveMessage = { tone: "ok" | "error"; text: string } | null;

/** Blocos de produto que mudam a ordem de prioridade arrastando (ou pelas setas do teclado/botões). */
export function ProductOrderList({
  products,
  categoryNames = {},
  variant = "full",
}: {
  products: Product[];
  categoryNames?: Record<string, string>;
  variant?: "full" | "compact";
}) {
  const [order, setOrder] = useState(() => products.map((product) => product.id));
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<SaveMessage>(null);
  const orderRef = useRef(order);
  const savedRef = useRef(order.join("|"));
  const draggingRef = useRef<string | null>(null);
  const droppedRef = useRef(false);

  const byId = new Map(products.map((product) => [product.id, product]));
  const items = order.map((id) => byId.get(id)).filter((product): product is Product => Boolean(product));

  function updateOrder(next: string[]) {
    orderRef.current = next;
    setOrder(next);
  }

  function revertToSaved() {
    updateOrder(savedRef.current.split("|").filter(Boolean));
  }

  async function persist(next: string[]) {
    const previous = savedRef.current;
    setSaving(true);
    setMessage(null);
    try {
      const result = await reorderProductsAction(next);
      if (result.ok) {
        savedRef.current = next.join("|");
        setMessage({ tone: "ok", text: "Ordem de prioridade salva." });
      } else {
        savedRef.current = previous;
        revertToSaved();
        setMessage({ tone: "error", text: result.error ?? "Não foi possível salvar a ordem." });
      }
    } catch {
      revertToSaved();
      setMessage({ tone: "error", text: "Não foi possível salvar a ordem. Tente novamente." });
    } finally {
      setSaving(false);
    }
  }

  function commit(next: string[]) {
    if (next.join("|") === orderRef.current.join("|")) return;
    updateOrder(next);
    void persist(next);
  }

  function moveBy(id: string, delta: number) {
    if (saving) return;
    const list = orderRef.current;
    const index = list.indexOf(id);
    const target = index + delta;
    if (index < 0 || target < 0 || target >= list.length) return;
    const next = [...list];
    [next[index], next[target]] = [next[target], next[index]];
    commit(next);
  }

  function startDrag(event: React.DragEvent<HTMLElement>, product: Product) {
    draggingRef.current = product.id;
    droppedRef.current = false;
    setDraggingId(product.id);
    setMessage(null);
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("text/plain", product.id);
    const row = (event.currentTarget as HTMLElement).closest("li");
    try {
      if (row) event.dataTransfer.setDragImage(row, 28, 28);
    } catch {
      // Drag image customizada é opcional; o arraste funciona sem ela.
    }
  }

  function dragOverItem(event: React.DragEvent<HTMLLIElement>, targetId: string) {
    const dragged = draggingRef.current;
    if (!dragged) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
    if (dragged === targetId) return;
    const list = orderRef.current;
    const from = list.indexOf(dragged);
    const target = list.indexOf(targetId);
    if (from < 0 || target < 0) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const after = event.clientY > rect.top + rect.height / 2;
    let insertAt = target + (after ? 1 : 0);
    if (from < insertAt) insertAt -= 1;
    if (insertAt === from) return;
    const next = [...list];
    next.splice(from, 1);
    next.splice(insertAt, 0, dragged);
    updateOrder(next);
  }

  function dropItem(event: React.DragEvent<HTMLLIElement>) {
    if (!draggingRef.current) return;
    event.preventDefault();
    droppedRef.current = true;
  }

  function endDrag() {
    if (!draggingRef.current) return;
    draggingRef.current = null;
    setDraggingId(null);
    if (!droppedRef.current) {
      // Soltou fora da lista ou cancelou com Esc: volta para a última ordem salva.
      revertToSaved();
      return;
    }
    droppedRef.current = false;
    const next = orderRef.current;
    if (next.join("|") !== savedRef.current && !saving) void persist(next);
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLElement>, id: string) {
    if (event.key === "ArrowUp") {
      event.preventDefault();
      moveBy(id, -1);
    } else if (event.key === "ArrowDown") {
      event.preventDefault();
      moveBy(id, 1);
    }
  }

  const handle = (product: Product, extra = "") => (
    <span
      role="button"
      tabIndex={0}
      draggable
      aria-label={`Arrastar ${product.name} para reordenar. Use as setas para cima e para baixo.`}
      title="Arraste para reordenar (ou use ↑ ↓)"
      onDragStart={(event) => startDrag(event, product)}
      onDragEnd={endDrag}
      onKeyDown={(event) => handleKeyDown(event, product.id)}
      className={`flex h-10 w-8 shrink-0 cursor-grab touch-none items-center justify-center rounded-[8px] text-mk-soft transition-colors hover:bg-[#f2f5fb] hover:text-mk-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cobalt-700 active:cursor-grabbing ${extra}`}
    >
      <GripVertical className="h-4 w-4" aria-hidden="true" />
    </span>
  );

  const status =
    saving || message ? (
      <p
        role="status"
        aria-live="polite"
        className={`mt-2 px-1 text-[12px] font-medium ${
          message?.tone === "error" ? "text-brick-600" : message?.tone === "ok" ? "text-mk-deal" : "text-mk-soft"
        }`}
      >
        {saving ? "Salvando ordem…" : message?.text}
      </p>
    ) : null;

  if (variant === "compact") {
    return (
      <div>
        <ol className="mt-4 flex flex-col divide-y divide-mk-line">
          {items.map((product, index) => (
            <li
              key={product.id}
              data-product-id={product.id}
              onDragOver={(event) => dragOverItem(event, product.id)}
              onDrop={dropItem}
              className={`flex items-center gap-2 py-2.5 transition-colors sm:gap-3 ${
                draggingId === product.id ? "rounded-[12px] bg-cobalt-50/70 ring-1 ring-cobalt-700" : ""
              }`}
            >
              {handle(product, draggingId === product.id ? "cursor-grabbing bg-cobalt-50 text-cobalt-700" : "")}
              <span className="w-6 shrink-0 text-right text-[12px] font-semibold tabular-nums text-mk-soft">{index + 1}</span>
              <div className="h-11 w-11 shrink-0 overflow-hidden rounded-[10px] border border-mk-line bg-[#eef3fb]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={product.image} alt="" className="h-full w-full object-cover" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[14px] font-semibold text-mk-ink">{product.name}</p>
                <p className="text-[12px] text-mk-soft">
                  {formatBRL(product.price)}
                  {discountPct(product) > 0 ? ` · ${discountPct(product)}% off` : ""}
                  {product.inStock ? "" : " · sob consulta"}
                </p>
              </div>
              <div className="flex shrink-0 items-center">
                <button
                  type="button"
                  onClick={() => moveBy(product.id, -1)}
                  disabled={index === 0 || saving}
                  aria-label={`Subir ${product.name}`}
                  className="flex h-9 w-9 items-center justify-center rounded-[8px] text-mk-soft transition-colors hover:bg-[#f2f5fb] hover:text-mk-ink disabled:pointer-events-none disabled:opacity-30"
                >
                  <ArrowUp className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => moveBy(product.id, 1)}
                  disabled={index === items.length - 1 || saving}
                  aria-label={`Descer ${product.name}`}
                  className="flex h-9 w-9 items-center justify-center rounded-[8px] text-mk-soft transition-colors hover:bg-[#f2f5fb] hover:text-mk-ink disabled:pointer-events-none disabled:opacity-30"
                >
                  <ArrowDown className="h-4 w-4" aria-hidden="true" />
                </button>
                <Link
                  href={`/admin/produtos/${product.id}`}
                  aria-label={`Editar ${product.name}`}
                  className="flex h-9 w-9 items-center justify-center rounded-[8px] text-cobalt-700 transition-colors hover:bg-cobalt-50"
                >
                  <Pencil className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
            </li>
          ))}
        </ol>
        {status}
      </div>
    );
  }

  return (
    <div>
      <ul className="mt-4 flex flex-col gap-3" aria-label="Produtos em ordem de prioridade">
        {items.map((product, index) => (
          <li
            key={product.id}
            data-product-id={product.id}
            onDragOver={(event) => dragOverItem(event, product.id)}
            onDrop={dropItem}
            className={`grid grid-cols-[auto_64px_minmax(0,1fr)] items-center gap-x-3 gap-y-3 rounded-[18px] border bg-white p-3 transition-shadow sm:grid-cols-[auto_64px_minmax(0,1fr)_150px_120px_auto] sm:gap-5 sm:p-4 ${
              draggingId === product.id
                ? "border-cobalt-700 bg-cobalt-50/50 shadow-[0_10px_24px_rgb(16_38_82/0.12)]"
                : "border-mk-line"
            }`}
          >
            {handle(product, draggingId === product.id ? "cursor-grabbing bg-cobalt-50 text-cobalt-700" : "")}
            <div className="h-16 w-16 overflow-hidden rounded-[12px] border border-mk-line bg-[#eef3fb]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={product.image} alt="" className="h-full w-full object-cover" />
            </div>
            <div className="min-w-0">
              <p className="truncate font-semibold text-mk-ink">{product.name}</p>
              <p className="mt-0.5 text-[12px] text-mk-soft">
                {product.sku} · {categoryNames[product.categorySlug] ?? product.categorySlug}
              </p>
              <p className="mt-1 flex flex-wrap items-center gap-2 text-[12px]">
                <span className="font-semibold tabular-nums text-mk-ink sm:hidden">{formatBRL(product.price)}</span>
                {product.inStock ? (
                  <span className="rounded-full bg-mk-deal/[0.08] px-2 py-0.5 font-semibold text-mk-deal">Em estoque</span>
                ) : (
                  <span className="rounded-full bg-brick-50 px-2 py-0.5 font-semibold text-brick-600">Sob consulta</span>
                )}
                {product.badge ? (
                  <span className="rounded-full bg-gold-300/25 px-2 py-0.5 font-semibold text-gold-800">{product.badge}</span>
                ) : null}
                {discountPct(product) > 0 ? (
                  <span className="rounded-full bg-brick-50 px-2 py-0.5 font-semibold text-brick-600">
                    {discountPct(product)}% off
                  </span>
                ) : null}
              </p>
            </div>
            <p className="hidden text-[14px] font-semibold tabular-nums text-mk-ink sm:block">{formatBRL(product.price)}</p>
            <p className="hidden text-[13px] text-mk-soft sm:block">{product.inStock ? "À venda" : "Sem estoque"}</p>
            <div className="col-span-3 flex flex-wrap items-center justify-end gap-1 border-t border-mk-line pt-2 sm:col-span-1 sm:border-0 sm:pt-0">
              <span className="mr-1 flex items-center">
                <button
                  type="button"
                  onClick={() => moveBy(product.id, -1)}
                  disabled={index === 0 || saving}
                  aria-label={`Subir ${product.name}`}
                  className="flex h-9 w-9 items-center justify-center rounded-[8px] text-mk-soft transition-colors hover:bg-[#f2f5fb] hover:text-mk-ink disabled:pointer-events-none disabled:opacity-30"
                >
                  <ArrowUp className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => moveBy(product.id, 1)}
                  disabled={index === items.length - 1 || saving}
                  aria-label={`Descer ${product.name}`}
                  className="flex h-9 w-9 items-center justify-center rounded-[8px] text-mk-soft transition-colors hover:bg-[#f2f5fb] hover:text-mk-ink disabled:pointer-events-none disabled:opacity-30"
                >
                  <ArrowDown className="h-4 w-4" aria-hidden="true" />
                </button>
              </span>
              <Link
                href={`/admin/produtos/${product.id}`}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-[10px] px-2.5 text-[13px] font-semibold text-cobalt-700 hover:bg-cobalt-50"
              >
                <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                Editar
              </Link>
              <form action={duplicateProductAction}>
                <input type="hidden" name="id" value={product.id} />
                <button
                  type="submit"
                  className="inline-flex min-h-9 items-center rounded-[10px] px-2.5 text-[13px] font-semibold text-mk-soft hover:bg-[#f2f5fb] hover:text-mk-ink"
                >
                  Duplicar
                </button>
              </form>
              <form action={deleteProductAction}>
                <input type="hidden" name="id" value={product.id} />
                <DeleteButton confirmMessage="Excluir este produto? As campanhas e os vídeos dele também são apagados. Essa ação não pode ser desfeita." />
              </form>
            </div>
          </li>
        ))}
      </ul>
      {status}
    </div>
  );
}
