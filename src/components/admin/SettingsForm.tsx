"use client";

import { useActionState } from "react";
import { settingsAction, type ActionState } from "@/app/admin/actions";
import { FormMessage, SubmitButton, areaClass, hintClass, inputClass, labelClass, keepTypedValues } from "@/components/admin/FormParts";
import type { Settings } from "@/lib/db";

const DAYS = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];

function Field({
  name,
  label,
  defaultValue,
  hint,
  placeholder,
  type = "text",
  className = "",
}: {
  name: string;
  label: string;
  defaultValue?: string | number;
  hint?: string;
  placeholder?: string;
  type?: string;
  className?: string;
}) {
  return (
    <div className={className}>
      <label className={labelClass} htmlFor={name}>
        {label}
      </label>
      <input id={name} name={name} type={type} defaultValue={defaultValue} placeholder={placeholder} className={inputClass} />
      {hint ? <p className={hintClass}>{hint}</p> : null}
    </div>
  );
}

export function SettingsForm({ settings }: { settings: Settings }) {
  const [state, action] = useActionState<ActionState, FormData>(settingsAction, null);
  const { store, hours, delivery } = settings;

  return (
    <form action={action} ref={keepTypedValues} className="mt-5 flex flex-col gap-5">
      <section className="rounded-[18px] border border-mk-line bg-white p-5">
        <h2 className="font-display text-[17px] font-bold text-mk-ink">Identidade da loja</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <Field name="name" label="Nome completo" defaultValue={store.name} />
          <Field name="shortName" label="Nome curto" defaultValue={store.shortName} />
          <Field name="tagline" label="Frase da loja" defaultValue={store.tagline} className="sm:col-span-2" />
          <div className="sm:col-span-2">
            <label className={labelClass} htmlFor="deliveryNote">
              Observação da entrega (texto curto)
            </label>
            <input id="deliveryNote" name="deliveryNote" defaultValue={store.deliveryNote} className={inputClass} />
          </div>
        </div>
      </section>

      <section className="rounded-[18px] border border-mk-line bg-white p-5">
        <h2 className="font-display text-[17px] font-bold text-mk-ink">Endereço e contato</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <Field name="city" label="Cidade" defaultValue={store.city} />
          <Field name="addressShort" label="Endereço curto" defaultValue={store.addressShort} />
          <Field name="address" label="Endereço completo" defaultValue={store.address} className="sm:col-span-2" />
          <Field name="landmark" label="Ponto de referência" defaultValue={store.landmark} className="sm:col-span-2" />
          <Field name="mapsUrl" label="Link do Google Maps" defaultValue={store.mapsUrl} className="sm:col-span-2" />
          <Field
            name="whatsappDigits"
            label="WhatsApp só com dígitos"
            defaultValue={store.whatsappDigits}
            hint="DDI + DDD + número. Ex.: 5512999999999"
          />
          <Field name="whatsappDisplay" label="WhatsApp como aparece" defaultValue={store.whatsappDisplay} />
          <Field name="secondaryPhone" label="Telefone alternativo" defaultValue={store.secondaryPhone} />
          <Field name="instagramHandle" label="Instagram" defaultValue={store.instagramHandle} />
          <Field name="instagramUrl" label="Link do Instagram" defaultValue={store.instagramUrl} className="sm:col-span-2" />
          <Field
            name="wholesaleMinOrder"
            label="Pedido mínimo (R$)"
            defaultValue={store.wholesaleMinOrder.toFixed(2).replace(".", ",")}
            hint="Valor mínimo para o pedido de atacado."
          />
        </div>
      </section>

      <section className="rounded-[18px] border border-mk-line bg-white p-5">
        <h2 className="font-display text-[17px] font-bold text-mk-ink">Horário de funcionamento</h2>
        <p className={hintClass}>Use 24 horas. O site calcula aberto/fechado na hora.</p>
        <div className="mt-4 grid gap-2">
          {DAYS.map((day, index) => (
            <div key={day} className="grid grid-cols-[96px_1fr_1fr] items-center gap-3">
              <span className="text-[13px] font-semibold text-mk-ink">{day}</span>
              <label className="flex items-center gap-2 text-[12px] text-mk-soft">
                Abre
                <input
                  type="number"
                  min={0}
                  max={23}
                  name={`open_${index}`}
                  defaultValue={hours[index].open}
                  className="h-10 w-full rounded-[10px] border border-mk-line bg-white px-2 text-[14px] tabular-nums text-mk-ink"
                />
              </label>
              <label className="flex items-center gap-2 text-[12px] text-mk-soft">
                Fecha
                <input
                  type="number"
                  min={1}
                  max={24}
                  name={`close_${index}`}
                  defaultValue={hours[index].close}
                  className="h-10 w-full rounded-[10px] border border-mk-line bg-white px-2 text-[14px] tabular-nums text-mk-ink"
                />
              </label>
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-[18px] border border-mk-line bg-white p-5">
        <h2 className="font-display text-[17px] font-bold text-mk-ink">Delivery</h2>
        <div className="mt-4 grid gap-4">
          <div>
            <label className={labelClass} htmlFor="deliveryCities">
              Cidades atendidas
            </label>
            <input
              id="deliveryCities"
              name="deliveryCities"
              defaultValue={delivery.cities.join(", ")}
              className={inputClass}
              placeholder="Aparecida, Guaratinguetá"
            />
            <p className={hintClass}>Separe por vírgula.</p>
          </div>
          <div>
            <label className={labelClass} htmlFor="shippingNote">
              Observação de envio
            </label>
            <textarea id="shippingNote" name="shippingNote" rows={2} defaultValue={delivery.shippingNote} className={areaClass} />
          </div>
          <div>
            <label className={labelClass} htmlFor="pickupNote">
              Observação de retirada
            </label>
            <textarea id="pickupNote" name="pickupNote" rows={2} defaultValue={delivery.pickupNote} className={areaClass} />
          </div>
        </div>
      </section>

      <div className="sticky bottom-4 flex flex-col gap-3 rounded-[18px] border border-mk-line bg-white/95 p-4 shadow-[0_12px_30px_rgb(16_38_82/0.12)] backdrop-blur sm:flex-row sm:items-center">
        <div className="min-w-0 flex-1">
          <FormMessage state={state} />
          <p className="text-[13px] text-mk-soft">As mudanças valem para a loja inteira assim que você salvar.</p>
        </div>
        <SubmitButton className="sm:px-8">Salvar ajustes</SubmitButton>
      </div>
    </form>
  );
}
