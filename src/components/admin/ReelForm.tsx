"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { Film } from "lucide-react";
import { reelAction, type ActionState } from "@/app/admin/actions";
import { FormMessage, SubmitButton, hintClass, inputClass, labelClass } from "@/components/admin/FormParts";
import { ImageField } from "@/components/admin/ImageField";
import type { Product } from "@/lib/catalog-types";
import type { Reel } from "@/lib/db";

export function ReelForm({ reel, products }: { reel?: Reel; products: Product[] }) {
  const [state, action] = useActionState<ActionState, FormData>(reelAction, null);
  const [productId, setProductId] = useState(reel?.productId ?? products[0]?.id ?? "");

  return (
    <form action={action} className="mt-4 grid gap-4 sm:grid-cols-2">
      {reel ? <input type="hidden" name="id" value={reel.id} /> : null}
      <input type="hidden" name="currentVideo" value={reel?.src ?? ""} />
      <input type="hidden" name="currentPoster" value={reel?.poster ?? ""} />

      <div>
        <label className={labelClass} htmlFor="productId">
          Produto do vídeo
        </label>
        <select
          id="productId"
          name="productId"
          required
          value={productId}
          onChange={(event) => setProductId(event.target.value)}
          className={inputClass}
        >
          <option value="">Escolha…</option>
          {products.map((product) => (
            <option key={product.id} value={product.id}>
              {product.name}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label className={labelClass} htmlFor="durationSec">
          Duração (segundos)
        </label>
        <input
          id="durationSec"
          name="durationSec"
          inputMode="numeric"
          defaultValue={reel?.durationSec ?? 8}
          placeholder="8"
          className={inputClass}
        />
      </div>
      <div>
        <label className={labelClass} htmlFor="videoFile">
          Arquivo de vídeo
        </label>
        <input
          id="videoFile"
          name="videoFile"
          type="file"
          accept="video/mp4,video/webm,video/quicktime"
          required={!reel}
          className="mt-1.5 block w-full rounded-[12px] border border-mk-line bg-white px-3 py-2 text-[13px] text-mk-ink file:mr-3 file:rounded-[8px] file:border-0 file:bg-cobalt-700 file:px-3 file:py-1.5 file:text-[12px] file:font-semibold file:text-white"
        />
        <p className={hintClass}>MP4, WebM ou MOV até 64 MB.</p>
        {reel ? (
          <p className="mt-1 truncate text-[12px] text-mk-soft">
            Atual: <span className="font-mono">{reel.src}</span>
          </p>
        ) : null}
      </div>
      <div>
        <ImageField
          name="posterFile"
          label="Capa do vídeo"
          current={reel?.poster}
          required={!reel}
          hint="Aparece antes do vídeo tocar."
        />
      </div>
      <label className="flex min-h-11 items-center gap-3 rounded-[12px] bg-[#f7f9fe] px-3 text-[14px] font-medium text-mk-ink">
        <input type="checkbox" name="active" defaultChecked={reel?.active ?? true} className="h-4 w-4 accent-cobalt-700" />
        Vídeo publicado
      </label>
      <div className="flex items-end">
        <a
          href={reel?.src}
          target="_blank"
          rel="noreferrer"
          className={`inline-flex min-h-11 items-center gap-2 text-[13px] font-semibold text-cobalt-700 hover:underline ${reel ? "" : "pointer-events-none opacity-40"}`}
        >
          <Film className="h-4 w-4" aria-hidden="true" />
          Abrir vídeo atual
        </a>
      </div>
      <div className="sm:col-span-2">
        <FormMessage state={state} />
      </div>
      <div className="flex items-center gap-3 sm:col-span-2">
        <SubmitButton>{reel ? "Salvar vídeo" : "Publicar vídeo"}</SubmitButton>
        {reel ? (
          <Link href="/admin/videos" className="text-[13px] font-semibold text-mk-soft hover:text-mk-ink">
            Cancelar edição
          </Link>
        ) : null}
      </div>
    </form>
  );
}
