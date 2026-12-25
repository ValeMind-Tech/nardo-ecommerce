"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { Check, ExternalLink, Palette } from "lucide-react";
import { appearanceAction, type ActionState } from "@/app/admin/actions";
import { FormMessage, SubmitButton, hintClass, inputClass, labelClass, keepTypedValues } from "@/components/admin/FormParts";

const HEX = /^#[0-9a-f]{6}$/i;

/** Mesmo degradê azul do CSS (:root --site-pattern), para a prévia bater com o site. */
const DEFAULT_PATTERN =
  "radial-gradient(ellipse 75% 80% at 95% 15%,#afc2fc,transparent 81%),radial-gradient(ellipse 70% 75% at 7% 87%,#bddaff,transparent 86%),linear-gradient(145deg,#adc9ff,#eff9ff 46%,#d2cbff 86%,#90b8ee)";

const PRESETS = [
  { label: "Azul névoa", value: "#edf3ff" },
  { label: "Cinza claro", value: "#f4f6fb" },
  { label: "Branco", value: "#ffffff" },
  { label: "Creme", value: "#fff7ed" },
  { label: "Areia", value: "#f6eee1" },
  { label: "Rosa", value: "#fdf0f6" },
  { label: "Lilás", value: "#f4f0ff" },
  { label: "Verde água", value: "#ecfbf4" },
];

const CARD = "flex cursor-pointer items-start gap-3 rounded-[12px] border p-3 transition-colors";

export function AppearanceForm({ background }: { background?: string }) {
  const [state, action] = useActionState<ActionState, FormData>(appearanceAction, null);
  const [mode, setMode] = useState<"default" | "custom">(background ? "custom" : "default");
  const [color, setColor] = useState(background ?? "#edf3ff");
  const [hexInput, setHexInput] = useState(background ?? "#edf3ff");
  const hexValid = HEX.test(hexInput);
  const previewBackground = mode === "default" ? DEFAULT_PATTERN : color;

  function pickPreset(value: string) {
    setMode("custom");
    setColor(value);
    setHexInput(value);
  }

  function changeHex(raw: string) {
    setHexInput(raw);
    setMode("custom");
    const candidate = raw.trim().startsWith("#") ? raw.trim() : `#${raw.trim()}`;
    if (HEX.test(candidate)) setColor(candidate.toLowerCase());
  }

  return (
    <form
      action={action}
      ref={keepTypedValues}
      onSubmit={(event) => {
        if (mode === "custom" && !hexValid) event.preventDefault();
      }}
      className="mt-5"
    >
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
        <section className="rounded-[18px] border border-mk-line bg-white p-5">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-gold-300/25 text-gold-800">
              <Palette className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h2 className="font-display text-[18px] font-bold text-mk-ink">Fundo do site</h2>
              <p className="mt-0.5 text-[13px] leading-5 text-mk-soft">
                Escolha o fundo que aparece atrás do cabeçalho, dos painéis e das prateleiras em todas as páginas da loja.
              </p>
            </div>
          </div>

          <div className="mt-5 grid gap-2 sm:grid-cols-2">
            <label className={`${CARD} ${mode === "default" ? "border-cobalt-700 bg-cobalt-50" : "border-mk-line bg-white hover:bg-[#f9fbff]"}`}>
              <input
                type="radio"
                name="mode"
                value="default"
                checked={mode === "default"}
                onChange={() => setMode("default")}
                className="mt-1 h-4 w-4 accent-cobalt-700"
              />
              <span className="min-w-0 flex-1">
                <span className="flex items-center justify-between gap-2">
                  <span className="text-[14px] font-semibold text-mk-ink">Fundo padrão</span>
                  <span
                    aria-hidden="true"
                    className="h-7 w-12 shrink-0 rounded-[8px] border border-white/70 shadow-[inset_0_0_0_1px_rgb(16_38_82/0.08)]"
                    style={{ background: DEFAULT_PATTERN }}
                  />
                </span>
                <span className="mt-0.5 block text-[12px] leading-4 text-mk-soft">O degradê azul original da loja.</span>
              </span>
            </label>
            <label className={`${CARD} ${mode === "custom" ? "border-cobalt-700 bg-cobalt-50" : "border-mk-line bg-white hover:bg-[#f9fbff]"}`}>
              <input
                type="radio"
                name="mode"
                value="custom"
                checked={mode === "custom"}
                onChange={() => setMode("custom")}
                className="mt-1 h-4 w-4 accent-cobalt-700"
              />
              <span className="min-w-0 flex-1">
                <span className="flex items-center justify-between gap-2">
                  <span className="text-[14px] font-semibold text-mk-ink">Cor personalizada</span>
                  <span
                    aria-hidden="true"
                    className="h-7 w-12 shrink-0 rounded-[8px] border border-mk-line"
                    style={{ backgroundColor: color }}
                  />
                </span>
                <span className="mt-0.5 block text-[12px] leading-4 text-mk-soft">Uma cor fixa para o fundo do site.</span>
              </span>
            </label>
          </div>

          <div className={`mt-5 rounded-[14px] border border-mk-line p-4 transition-opacity ${mode === "custom" ? "opacity-100" : "opacity-70"}`}>
            <label className={labelClass} htmlFor="backgroundPicker">
              Cor do fundo
            </label>
            <div className="mt-2 flex flex-wrap items-center gap-3">
              <input
                id="backgroundPicker"
                type="color"
                name="background"
                value={color}
                onChange={(event) => {
                  const value = event.target.value.toLowerCase();
                  setColor(value);
                  setHexInput(value);
                  setMode("custom");
                }}
                aria-label="Escolher a cor do fundo"
                className="h-11 w-14 shrink-0 cursor-pointer rounded-[12px] border border-mk-line bg-white p-1"
              />
              <div className="min-w-[150px] flex-1">
                <input
                  id="backgroundHex"
                  type="text"
                  inputMode="text"
                  autoComplete="off"
                  spellCheck={false}
                  maxLength={7}
                  value={hexInput}
                  disabled={mode === "default"}
                  onChange={(event) => changeHex(event.target.value)}
                  onBlur={() => {
                    if (hexValid) setHexInput(color);
                  }}
                  aria-invalid={mode === "custom" && !hexValid}
                  aria-describedby="backgroundHexHint"
                  placeholder="#edf3ff"
                  className={`${inputClass} font-mono uppercase ${mode === "custom" && !hexValid ? "!border-brick-600" : ""}`}
                />
              </div>
            </div>
            <p
              id="backgroundHexHint"
              className={
                mode === "custom" && !hexValid
                  ? "mt-1.5 text-[12px] font-medium leading-4 text-brick-600"
                  : hintClass
              }
            >
              {mode === "custom" && !hexValid
                ? "Código inválido. Use o formato #rrggbb, como #f4f0ff."
                : "Use o seletor ou digite o código hexadecimal (#rrggbb)."}
            </p>

            <p className={`${labelClass} mt-4`}>Cores prontas</p>
            <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {PRESETS.map((preset) => {
                const active = mode === "custom" && color.toLowerCase() === preset.value;
                return (
                  <button
                    key={preset.value}
                    type="button"
                    onClick={() => pickPreset(preset.value)}
                    aria-pressed={active}
                    className={`flex min-h-11 items-center gap-2 rounded-[12px] border px-2.5 text-left text-[12px] font-semibold transition-colors ${
                      active ? "border-cobalt-700 bg-cobalt-50 text-mk-ink" : "border-mk-line bg-white text-mk-soft hover:bg-[#f9fbff]"
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-mk-line"
                      style={{ backgroundColor: preset.value }}
                    >
                      {active ? <Check className="h-3.5 w-3.5 text-cobalt-700" aria-hidden="true" /> : null}
                    </span>
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>

          <p className={`${hintClass} mt-3`}>
            Dica: prefira tons claros. Os textos e painéis da loja foram desenhados para fundos claros.
          </p>
        </section>

        <div className="flex flex-col gap-4">
          <section className="rounded-[18px] border border-mk-line bg-white p-5">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-display text-[17px] font-bold text-mk-ink">Prévia</h2>
              <span className="rounded-full bg-cobalt-50 px-2.5 py-1 font-mono text-[11px] font-bold text-cobalt-700">
                {mode === "default" ? "padrão" : color.toUpperCase()}
              </span>
            </div>

            <div
              aria-hidden="true"
              className="mt-3 overflow-hidden rounded-[16px] border border-mk-line p-3"
              style={{ background: previewBackground }}
            >
              <div className="flex flex-col gap-2.5">
                <div className="flex items-center gap-2 rounded-[12px] bg-white/75 px-2.5 py-2 shadow-[inset_0_1px_0_#ffffff66,0_1px_2px_rgb(16_38_82/0.10)]">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-[8px] bg-[#1f4fd1] text-[9px] font-extrabold text-white">
                    NV
                  </span>
                  <span className="h-6 flex-1 rounded-full bg-white/85 shadow-[inset_0_0_0_1px_rgb(16_38_82/0.06)]" />
                  <span className="h-6 w-16 shrink-0 rounded-full bg-[#102650]" />
                </div>

                <div className="rounded-[12px] bg-white/35 p-2.5 shadow-[inset_0_1px_0_#ffffff40,inset_0_0_0_1px_#ffffffa6]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold text-[#102652]">Vitrine em vídeo</span>
                    <span className="h-4 w-12 rounded-full bg-white/70" />
                  </div>
                  <div className="mt-2 grid grid-cols-3 gap-1.5">
                    {[0, 1, 2].map((index) => (
                      <div
                        key={index}
                        className="rounded-[8px] bg-white/80 p-1.5 shadow-[0_1px_2px_rgb(16_38_82/0.10)]"
                      >
                        <div
                          className="aspect-[3/4] rounded-[6px]"
                          style={{
                            background:
                              index === 1
                                ? "linear-gradient(135deg,#dcd2ff,#f2efff 55%,#e4dcff)"
                                : "linear-gradient(135deg,#c9dcff,#eef4ff 55%,#dfe8ff)",
                          }}
                        />
                      </div>
                    ))}
                  </div>
                </div>

                <div className="rounded-[12px] bg-[#f9fbff] px-3 py-2.5 shadow-[0_1px_2px_rgb(16_38_82/0.12)]">
                  <div className="h-2 w-24 rounded-full bg-[#102652]/15" />
                  <div className="mt-2 grid grid-cols-2 gap-2">
                    {[0, 1].map((index) => (
                      <div key={index} className="flex items-center gap-2 rounded-[8px] bg-white p-1.5">
                        <div
                          className="h-8 w-8 shrink-0 rounded-[6px]"
                          style={{ background: index === 0 ? "#dbe7ff" : "#efe3ff" }}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="h-1.5 w-4/5 rounded-full bg-[#102652]/15" />
                          <div className="mt-1.5 h-2 w-10 rounded-full bg-[#1f4fd1]" />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <p className="px-1 text-[11px] font-medium leading-4 text-[#102652]">
                  Passe o mouse sobre um card para ver a prévia tocar.
                </p>
              </div>
            </div>

            <p className="mt-3 text-[12px] leading-4 text-mk-soft">
              A prévia mostra como o fundo aparece atrás do cabeçalho, dos painéis e dos cards.
            </p>
          </section>

          <section className="rounded-[18px] border border-dashed border-cobalt-200 bg-cobalt-50/60 p-4">
            <p className="text-[13px] font-semibold text-mk-ink">Vale para todas as páginas da loja</p>
            <p className="mt-1 text-[12px] leading-4 text-mk-soft">
              Home, catálogo, página do produto, vídeos, lista e checkout. O painel administrativo não muda.
            </p>
            <Link
              href="/"
              target="_blank"
              className="mt-2 inline-flex min-h-8 items-center gap-1.5 text-[12px] font-semibold text-cobalt-700 hover:underline"
            >
              Abrir a loja <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </section>
        </div>
      </div>

      <div className="sticky bottom-4 mt-5 flex flex-col gap-3 rounded-[18px] border border-mk-line bg-white/95 p-4 shadow-[0_12px_30px_rgb(16_38_82/0.12)] backdrop-blur sm:flex-row sm:items-center">
        <div className="min-w-0 flex-1">
          <FormMessage state={state} />
          <p className="text-[13px] text-mk-soft">A loja usa o novo fundo assim que você salvar.</p>
        </div>
        <SubmitButton className="sm:px-8">Salvar aparência</SubmitButton>
      </div>
    </form>
  );
}
