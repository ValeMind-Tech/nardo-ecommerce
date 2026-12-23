"use client";

import { useEffect, useRef, useState } from "react";
import { ImagePlus } from "lucide-react";
import { hintClass, labelClass } from "@/components/admin/FormParts";
import { validateImageInput } from "@/lib/video-files";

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
  const [error, setError] = useState<string | null>(null);
  const acceptedRef = useRef<File | null>(null);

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
            aria-invalid={error ? true : undefined}
            onChange={(event) => {
              const input = event.currentTarget;
              const file = input.files?.[0];
              if (!file) return;
              const problem = validateImageInput(file.size, file.type);
              if (problem) {
                // Mantém a escolha válida anterior (se houver) e mostra o motivo na hora.
                const previous = acceptedRef.current;
                if (previous) {
                  try {
                    const transfer = new DataTransfer();
                    transfer.items.add(previous);
                    input.files = transfer.files;
                  } catch {
                    input.value = "";
                    acceptedRef.current = null;
                    setObjectUrl(null);
                    setPreview(current ?? null);
                  }
                } else {
                  input.value = "";
                }
                setError(problem);
                return;
              }
              acceptedRef.current = file;
              if (objectUrl) URL.revokeObjectURL(objectUrl);
              const url = URL.createObjectURL(file);
              setObjectUrl(url);
              setPreview(url);
              setError(null);
            }}
          />
        </label>
      </div>
      {error ? (
        <p role="alert" className="mt-1.5 rounded-[10px] bg-brick-50 px-3 py-2 text-[12px] font-medium leading-4 text-brick-600">
          {error}
        </p>
      ) : hint ? (
        <p className={hintClass}>{hint}</p>
      ) : null}
    </div>
  );
}
