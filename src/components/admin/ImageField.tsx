"use client";

import { useEffect, useState } from "react";
import { ImagePlus } from "lucide-react";
import { hintClass, labelClass } from "@/components/admin/FormParts";

export function ImageField({
  name,
  label,
  current,
  required = false,
  hint,
}: {
  name: string;
  label: string;
  current?: string | null;
  required?: boolean;
  hint?: string;
}) {
  const [preview, setPreview] = useState<string | null>(current ?? null);
  const [objectUrl, setObjectUrl] = useState<string | null>(null);

  useEffect(() => () => {
    if (objectUrl) URL.revokeObjectURL(objectUrl);
  }, [objectUrl]);

  return (
    <div>
      <span className={labelClass}>{label}</span>
      <div className="mt-1.5 flex items-center gap-3">
        <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-[14px] border border-mk-line bg-[#eef3fb]">
          {preview ? (
            <img src={preview} alt="Prévia da imagem" className="h-full w-full object-cover" />
          ) : (
            <ImagePlus className="h-6 w-6 text-mk-soft" aria-hidden="true" />
          )}
        </div>
        <label className="inline-flex min-h-11 cursor-pointer items-center rounded-[12px] border border-mk-line bg-white px-4 text-[13px] font-semibold text-mk-ink transition-colors hover:bg-mk-action-tint">
          Escolher imagem
          <input
            type="file"
            name={name}
            accept="image/jpeg,image/png,image/webp,image/avif"
            className="sr-only"
            required={required && !current}
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (!file) return;
              if (objectUrl) URL.revokeObjectURL(objectUrl);
              const url = URL.createObjectURL(file);
              setObjectUrl(url);
              setPreview(url);
            }}
          />
        </label>
      </div>
      {hint ? <p className={hintClass}>{hint}</p> : null}
    </div>
  );
}
