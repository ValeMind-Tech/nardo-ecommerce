"use client";

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronDown, MapPin, Store, Truck, Package, X } from "lucide-react";
import { useCatalog } from "@/components/catalog/CatalogProvider";
import type { FulfillmentMethod } from "@/lib/whatsapp";

const key = "nv-delivery-v1";

const initial = {
  method: "retirada" as FulfillmentMethod,
  street: "", number: "", extra: "", district: "", city: "", zip: "",
};
type Delivery = typeof initial;
type Selection = { value: Delivery; update: (value: Delivery) => void };
const DeliveryContext = createContext<Selection | null>(null);

export function DeliveryProvider({ children }: { children: ReactNode }) {
  const { delivery } = useCatalog();
  const [value, setValue] = useState(initial);
  useEffect(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(key) ?? "null");
      if (saved && ["retirada", "delivery", "envio"].includes(saved.method) &&
        Object.keys(initial).every(field => typeof saved[field] === "string") &&
        (saved.method !== "delivery" || delivery.cities.includes(saved.city))) setValue(saved);
    } catch { /* A seleção também funciona sem armazenamento. */ }
  }, [delivery.cities]);

  function update(next: Delivery) {
    setValue(next);
    try {
      if (next.method === "retirada") sessionStorage.removeItem(key);
      else sessionStorage.setItem(key, JSON.stringify(next));
    } catch { /* Mantém a escolha na memória da página. */ }
  }

  return <DeliveryContext.Provider value={{ value, update }}>{children}</DeliveryContext.Provider>;
}

export function useDelivery() {
  const selection = useContext(DeliveryContext);
  if (!selection) throw new Error("DeliveryProvider ausente");
  return selection;
}

export function deliveryAddress(d: Delivery) {
  if (d.method === "retirada") return "";
  return [d.street.trim(), d.number.trim(), d.extra.trim(), d.district.trim(),
    d.city.trim() + (d.method === "delivery" ? "/SP" : ""), d.zip.trim() && "CEP " + d.zip.trim()]
    .filter(Boolean).join(", ");
}

export function DeliveryFields({ value, update, addressPicker, useSavedAddress }: Selection & {
  addressPicker?: ReactNode;
  useSavedAddress?: boolean;
}) {
  const { store, delivery } = useCatalog();
  const cities = delivery.cities.length ? delivery.cities : [store.city.replace(/\/.*$/, "")];
  const local = value.method === "delivery";
  const options = [
    { method: "retirada" as const, label: "Retirar na loja", detail: store.addressShort, Icon: Store },
    { method: "delivery" as const, label: "Receber em casa", detail: cities.join(" e "), Icon: Truck },
    { method: "envio" as const, label: "Envio para outra cidade", detail: delivery.shippingNote, Icon: Package },
  ];
  function input(field: Exclude<keyof Delivery, "method">, label: string, autocomplete: string, optional = false) {
    return (
      <label className={`delivery-${field}`}>{label}
        <input value={value[field]} required={!optional} maxLength={field === "zip" ? 9 : 100}
          autoComplete={autocomplete} inputMode={field === "zip" ? "numeric" : "text"}
          pattern={field === "zip" ? "[0-9]{5}-?[0-9]{3}" : optional ? undefined : ".*\\S.*"}
          title={field === "zip" ? "Informe os 8 dígitos do CEP" : undefined}
          onChange={e => update({ ...value, [field]: e.target.value })} />
      </label>
    );
  }
  return (
    <fieldset className="delivery-options">
      <legend className="sr-only">Forma de entrega</legend>
      {options.map(({ method, Icon, label, detail }) => (
        <label key={method} className="delivery-option">
          <Icon size={20} aria-hidden />
          <span><strong>{label}</strong><small>{detail}</small></span>
          <input type="radio" name="fulfillment" value={method} checked={value.method === method}
            onChange={() => update(method === "retirada" ? initial : {
              ...value, method, city: method === "delivery" ? cities[0] : "",
            })} />
        </label>
      ))}
      {value.method === "retirada" ? (
        <a href={store.mapsUrl} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-cobalt-700 underline">
          <MapPin size={16} /> Ver loja no Google Maps
        </a>
      ) : (
        <>
          {addressPicker}
          {!useSavedAddress && <div className="delivery-fields">
            {local ? (
              <label className="delivery-city">Cidade
                <select value={value.city} autoComplete="address-level2" onChange={e => update({ ...value, city: e.target.value })}>
                  {cities.map(city => <option key={city}>{city}</option>)}
                </select>
              </label>
            ) : input("city", "Cidade e UF", "address-level2")}
            {input("district", "Bairro", "address-level3")}
            {input("street", "Rua ou avenida", "address-line1")}
            {input("number", "Número", "off")}
            {input("extra", "Complemento (opcional)", "address-line2", true)}
            {input("zip", local ? "CEP (opcional)" : "CEP", "postal-code", local)}
          </div>}
          <p className="mt-3 text-sm text-mk-soft">A loja confirma o frete e o prazo pelo WhatsApp.</p>
        </>
      )}
    </fieldset>
  );
}

export function DeliveryButton() {
  const { store } = useCatalog();
  const { value, update } = useDelivery();
  const [draft, setDraft] = useState(value);
  const dialog = useRef<HTMLDialogElement>(null);
  const pickup = value.method === "retirada";
  const title = pickup ? "Retirar em Aparecida" : value.city ? "Entregar em " + value.city : "Receber em casa";
  const line = pickup ? store.addressShort.split(" – ")[0] : [value.street, value.number].filter(Boolean).join(", ") || "Informar endereço";
  return (
    <>
      <button type="button" className="delivery-button" aria-haspopup="dialog" onClick={() => {
        setDraft(value);
        dialog.current?.showModal();
      }}>
        <MapPin size={18} aria-hidden /><span><small>{title}</small><strong>{line}</strong></span><ChevronDown size={16} aria-hidden />
      </button>
      <dialog ref={dialog} className="delivery-dialog" aria-label="Como quer receber seu pedido?"
        onClick={e => { if (e.target === e.currentTarget) dialog.current?.close(); }}>
        <form onSubmit={e => { e.preventDefault(); update(draft); dialog.current?.close(); }}>
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-xl font-bold">Como quer receber seu pedido?</h2>
            <button type="button" className="grid size-11 shrink-0 place-items-center rounded-full bg-mk-action-tint" aria-label="Fechar" onClick={() => dialog.current?.close()}><X size={19} /></button>
          </div>
          <DeliveryFields value={draft} update={setDraft} />
          <button type="submit" className="mt-3 min-h-12 w-full rounded-full bg-cobalt-700 font-bold text-white">
            {draft.method === "retirada" ? "Confirmar retirada" : "Usar este endereço"}
          </button>
        </form>
      </dialog>
    </>
  );
}
