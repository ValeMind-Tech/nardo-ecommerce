"use client";

import { useRef, useState, type FormEvent } from "react";
import { Check, LoaderCircle, MapPin, Pencil, Plus, Star, Trash2 } from "lucide-react";
import { callApi, goToLogin } from "./api";
import { useCustomer } from "./CustomerProvider";
import { Panel } from "./frames";
import { BTN_DANGER, BTN_PRIMARY, BTN_SECONDARY, Checkbox, Field, FieldError, focusFirstError, INPUT, Notice, SubmitButton } from "./ui";
import type { CustomerAddress } from "@/lib/customer-addresses";
import {
  addressLines,
  addressTitle,
  EMPTY_ADDRESS,
  formatPhone,
  formatZip,
  UF_LIST,
  validateAddress,
  type AddressForm,
  type FieldErrors,
} from "@/lib/customer-ui";

function toForm(address: CustomerAddress): AddressForm {
  return {
    label: address.label,
    recipient: address.recipient,
    phone: address.phone ? formatPhone(address.phone) : "",
    zip: formatZip(address.zip),
    street: address.street,
    number: address.number,
    complement: address.complement,
    district: address.district,
    city: address.city,
    state: address.state,
    isDefault: address.isDefault,
  };
}

export function AddressesClient({ initialAddresses, maxAddresses }: { initialAddresses: CustomerAddress[]; maxAddresses: number }) {
  const { customer } = useCustomer();
  const formRef = useRef<HTMLFormElement>(null);
  const zipRequest = useRef<AbortController | null>(null);
  const [addresses, setAddresses] = useState<CustomerAddress[]>(initialAddresses);
  const [banner, setBanner] = useState<{ tone: "success" | "error" | "info"; text: string; retry?: () => void } | null>(null);

  const [mode, setMode] = useState<"closed" | "create" | "edit">("closed");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingWasDefault, setEditingWasDefault] = useState(false);
  const [form, setForm] = useState<AddressForm>(EMPTY_ADDRESS);
  const [fields, setFields] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [lookingUpZip, setLookingUpZip] = useState(false);
  const [zipFeedback, setZipFeedback] = useState("");

  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const atLimit = addresses.length >= maxAddresses;

  async function reloadAddresses(): Promise<CustomerAddress[] | null> {
    const res = await callApi<{ addresses: CustomerAddress[] }>("/api/cliente/enderecos", { method: "GET" });
    if (res.ok) {
      setAddresses(res.data.addresses);
      return res.data.addresses;
    }
    if (res.status === 401) {
      goToLogin();
      return null;
    }
    setBanner({
      tone: "error",
      text: res.error,
      retry: () => {
        void reloadAddresses();
      },
    });
    return null;
  }

  function openCreate() {
    clearZipLookup();
    setBanner(null);
    setFormError(null);
    setFields({});
    setEditingId(null);
    setEditingWasDefault(false);
    setForm({
      ...EMPTY_ADDRESS,
      recipient: customer?.name ?? "",
      phone: formatPhone(customer?.phone ?? ""),
      isDefault: addresses.length === 0,
    });
    setMode("create");
    setConfirmDeleteId(null);
  }

  function openEdit(address: CustomerAddress) {
    clearZipLookup();
    setBanner(null);
    setFormError(null);
    setFields({});
    setEditingId(address.id);
    setEditingWasDefault(address.isDefault);
    setForm(toForm(address));
    setMode("edit");
    setConfirmDeleteId(null);
  }

  function closeForm() {
    clearZipLookup();
    setMode("closed");
    setEditingId(null);
    setFormError(null);
    setFields({});
  }

  function updateField<K extends keyof AddressForm>(key: K, value: AddressForm[K]) {
    if (key === "zip") clearZipLookup();
    setForm((prev) => ({ ...prev, [key]: value }));
    if (fields[key]) {
      setFields((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
  }

  function clearZipLookup() {
    zipRequest.current?.abort();
    setLookingUpZip(false);
    setZipFeedback("");
  }

  async function lookupZip() {
    const zip = form.zip.replace(/\D/g, "");
    if (zip.length !== 8) {
      setZipFeedback("Informe os oito dígitos do CEP para buscar o endereço.");
      return;
    }
    clearZipLookup();
    const request = new AbortController();
    zipRequest.current = request;
    setLookingUpZip(true);
    try {
      const response = await fetch("https://viacep.com.br/ws/" + zip + "/json/", {
        signal: AbortSignal.any([request.signal, AbortSignal.timeout(5_000)]),
      });
      if (!response.ok) throw new Error();
      const result = await response.json();
      if (request.signal.aborted) return;
      if (result.erro || typeof result.localidade !== "string" || !UF_LIST.some((uf) => uf === result.uf)) {
        setZipFeedback("CEP não encontrado. Você pode preencher o endereço manualmente.");
        return;
      }
      const found = {
        city: result.localidade.slice(0, 80) as string,
        state: result.uf as string,
        street: typeof result.logradouro === "string" ? result.logradouro.slice(0, 160) : "",
        district: typeof result.bairro === "string" ? result.bairro.slice(0, 80) : "",
      };
      const keys = Object.keys(found) as Array<keyof typeof found>;
      setForm((current) => {
        const next = { ...current };
        for (const key of keys) if (found[key] && current[key] === form[key]) next[key] = found[key];
        return next;
      });
      setFields((previous) => {
        const next = { ...previous };
        for (const key of keys) if (found[key]) delete next[key];
        return next;
      });
      setZipFeedback("Confira o endereço encontrado e complete número e complemento.");
    } catch {
      if (!request.signal.aborted) setZipFeedback("A busca por CEP está indisponível. Você pode preencher os campos manualmente.");
    } finally {
      if (!request.signal.aborted) setLookingUpZip(false);
    }
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFormError(null);

    const localErrors = validateAddress(form);
    if (Object.keys(localErrors).length > 0) {
      setFields(localErrors);
      focusFirstError(
        formRef.current,
        ["label", "recipient", "phone", "zip", "street", "number", "complement", "district", "city", "state"],
        localErrors,
      );
      return;
    }

    setFields({});
    setSaving(true);
    const body = {
      label: form.label.trim(),
      recipient: form.recipient.trim(),
      phone: form.phone.trim(),
      zip: form.zip.trim(),
      street: form.street.trim(),
      number: form.number.trim(),
      complement: form.complement.trim(),
      district: form.district.trim(),
      city: form.city.trim(),
      state: form.state.trim().toUpperCase(),
      isDefault: form.isDefault,
    };

    const res =
      mode === "edit" && editingId
        ? await callApi<{ address: CustomerAddress }>(`/api/cliente/enderecos/${editingId}`, { method: "PUT", body })
        : await callApi<{ address: CustomerAddress }>("/api/cliente/enderecos", { method: "POST", body });
    setSaving(false);

    if (res.ok) {
      closeForm();
      await reloadAddresses();
      setBanner({
        tone: "success",
        text: mode === "edit" ? "Endereço atualizado." : "Endereço salvo com sucesso.",
      });
      return;
    }

    if (res.status === 401) {
      goToLogin();
      return;
    }

    if (res.status === 404) {
      closeForm();
      await reloadAddresses();
      setBanner({ tone: "info", text: "Este endereço não existe mais." });
      return;
    }

    if (res.status === 409) {
      closeForm();
      await reloadAddresses();
      setBanner({
        tone: "info",
        text: `Você pode guardar até ${maxAddresses} endereços. Exclua um para adicionar outro.`,
      });
      return;
    }

    if (Object.keys(res.fields).length > 0) {
      setFields(res.fields);
      focusFirstError(
        formRef.current,
        ["label", "recipient", "phone", "zip", "street", "number", "complement", "district", "city", "state"],
        res.fields,
      );
    }
    setFormError(res.error);
  }

  async function handleSetDefault(address: CustomerAddress) {
    if (busyId) return;
    setBusyId(address.id);
    setBanner(null);
    const res = await callApi<{ address: CustomerAddress }>(`/api/cliente/enderecos/${address.id}/padrao`, {
      method: "POST",
      body: {},
    });
    setBusyId(null);

    if (res.ok) {
      await reloadAddresses();
      setBanner({ tone: "success", text: `${addressTitle(address)} agora é o seu endereço padrão.` });
      return;
    }

    if (res.status === 401) {
      goToLogin();
      return;
    }

    if (res.status === 404) {
      await reloadAddresses();
      setBanner({ tone: "info", text: "Este endereço não existe mais." });
      return;
    }

    setBanner({ tone: "error", text: res.error });
  }

  async function handleDelete(address: CustomerAddress) {
    if (busyId) return;
    setBusyId(address.id);
    setBanner(null);
    const wasDefault = address.isDefault;
    const res = await callApi(`/api/cliente/enderecos/${address.id}`, {
      method: "DELETE",
      body: {},
    });
    setBusyId(null);
    setConfirmDeleteId(null);

    if (res.ok) {
      if (editingId === address.id) closeForm();
      const updated = await reloadAddresses();
      if (updated) {
        if (wasDefault && updated.length > 0) {
          const nextDefault = updated.find((item) => item.isDefault) ?? updated[0];
          setBanner({ tone: "success", text: `Endereço excluído. ${addressTitle(nextDefault)} agora é o padrão.` });
        } else {
          setBanner({ tone: "success", text: "Endereço excluído." });
        }
      }
      return;
    }

    if (res.status === 401) {
      goToLogin();
      return;
    }

    if (res.status === 404) {
      await reloadAddresses();
      setBanner({ tone: "info", text: "Este endereço não existe mais." });
      return;
    }

    setBanner({ tone: "error", text: res.error });
  }

  return (
    <div className="space-y-5">
      {banner ? (
        <Notice tone={banner.tone}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>{banner.text}</span>
            {banner.retry ? (
              <button type="button" onClick={banner.retry} className="font-semibold underline underline-offset-4">
                Tentar de novo
              </button>
            ) : null}
          </div>
        </Notice>
      ) : null}

      {mode !== "closed" ? (
        <Panel title={mode === "edit" ? "Editar endereço" : "Novo endereço"} headingId="form-endereco-titulo">
          <form ref={formRef} onSubmit={handleSubmit} noValidate className="mt-4 space-y-4">
            {formError ? <Notice tone="error">{formError}</Notice> : null}
            <p className="text-sm text-mk-soft">Selecione um endereço sugerido pelo navegador ou busque pelo CEP.</p>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                name="label"
                label="Apelido"
                optional
                type="text"
                maxLength={40}
                placeholder="Ex.: Loja, Casa, Depósito"
                value={form.label}
                onChange={(e) => updateField("label", e.target.value)}
                error={fields.label}
              />
              <Field
                name="recipient"
                label="Quem recebe"
                type="text"
                autoComplete="shipping name"
                maxLength={120}
                required
                placeholder="Nome de quem vai receber"
                value={form.recipient}
                onChange={(e) => updateField("recipient", e.target.value)}
                error={fields.recipient}
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                name="phone"
                label="Telefone para entrega"
                optional
                type="tel"
                inputMode="tel"
                autoComplete="shipping tel"
                maxLength={30}
                placeholder="(12) 99999-0000"
                value={form.phone}
                onChange={(e) => updateField("phone", e.target.value)}
                error={fields.phone}
              />
              <div>
                <Field
                  name="zip"
                  label="CEP"
                  type="text"
                  inputMode="numeric"
                  autoComplete="shipping postal-code"
                  maxLength={9}
                  required
                  placeholder="12570-000"
                  value={form.zip}
                  onChange={(e) => updateField("zip", formatZip(e.target.value))}
                  error={fields.zip}
                />
                <button type="button" onClick={lookupZip} disabled={lookingUpZip || saving} className="min-h-11 text-sm font-semibold text-cobalt-700 underline disabled:opacity-60">
                  {lookingUpZip ? "Buscando endereço…" : "Buscar endereço pelo CEP"}
                </button>
              </div>
            </div>
            {zipFeedback ? <p role="status" className="text-sm text-mk-soft">{zipFeedback}</p> : null}

            <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_9.5rem]">
              <Field
                name="street"
                label="Rua ou avenida"
                type="text"
                autoComplete="shipping address-line1"
                maxLength={160}
                required
                placeholder="Nome da rua"
                value={form.street}
                onChange={(e) => updateField("street", e.target.value)}
                error={fields.street}
              />
              <Field
                name="number"
                label="Número"
                optional
                type="text"
                maxLength={20}
                placeholder="Ex.: 120"
                value={form.number}
                onChange={(e) => updateField("number", e.target.value)}
                error={fields.number}
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                name="complement"
                label="Complemento"
                optional
                type="text"
                autoComplete="shipping address-line2"
                maxLength={80}
                placeholder="Sala, bloco, referência"
                value={form.complement}
                onChange={(e) => updateField("complement", e.target.value)}
                error={fields.complement}
              />
              <Field
                name="district"
                label="Bairro"
                optional
                type="text"
                autoComplete="shipping address-level3"
                maxLength={80}
                placeholder="Nome do bairro"
                value={form.district}
                onChange={(e) => updateField("district", e.target.value)}
                error={fields.district}
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_9.5rem]">
              <Field
                name="city"
                label="Cidade"
                type="text"
                autoComplete="shipping address-level2"
                maxLength={80}
                required
                placeholder="Ex.: Aparecida"
                value={form.city}
                onChange={(e) => updateField("city", e.target.value)}
                error={fields.city}
              />
              <div>
                <label htmlFor="endereco-estado" className="block text-[14px] font-semibold text-mk-ink">
                  Estado (UF)
                </label>
                <select
                  id="endereco-estado"
                  name="state"
                  autoComplete="shipping address-level1"
                  required
                  value={form.state}
                  onChange={(e) => updateField("state", e.target.value)}
                  aria-invalid={fields.state ? true : undefined}
                  aria-describedby={fields.state ? "endereco-estado-erro" : undefined}
                  className={`${INPUT} mt-1.5`}
                >
                  <option value="">Escolha</option>
                  {UF_LIST.map((uf) => (
                    <option key={uf} value={uf}>
                      {uf}
                    </option>
                  ))}
                </select>
                <FieldError id="endereco-estado-erro">{fields.state}</FieldError>
              </div>
            </div>

            {mode === "edit" && editingWasDefault ? (
              <p className="text-[13.5px] text-mk-soft">Este já é o seu endereço padrão. Para trocar, escolha outro endereço da lista.</p>
            ) : (
              <Checkbox name="isDefault" checked={form.isDefault} onChange={(checked) => updateField("isDefault", checked)}>
                Usar como endereço padrão
              </Checkbox>
            )}

            <div className="flex flex-wrap gap-3 pt-2">
              <SubmitButton pending={saving}>{mode === "edit" ? "Salvar alterações" : "Salvar endereço"}</SubmitButton>
              <button type="button" onClick={closeForm} disabled={saving} className={BTN_SECONDARY}>
                Cancelar
              </button>
            </div>
          </form>
        </Panel>
      ) : null}

      <Panel>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-[1.25rem] font-bold leading-tight tracking-[-0.03em] text-mk-ink">
              Endereços salvos
            </h2>
            <p className="tabular-nums mt-0.5 text-[13.5px] text-mk-soft">
              {addresses.length} de {maxAddresses} usados
            </p>
          </div>
          {addresses.length > 0 && !atLimit && mode === "closed" ? (
            <button type="button" onClick={openCreate} className={BTN_PRIMARY}>
              <Plus className="h-5 w-5" aria-hidden="true" />
              Adicionar endereço
            </button>
          ) : null}
        </div>

        {atLimit ? (
          <div className="mt-4">
            <Notice tone="info">
              Você pode guardar até {maxAddresses} endereços. Exclua um para adicionar outro.
            </Notice>
          </div>
        ) : null}

        {addresses.length === 0 ? (
          <div className="mt-5 conta-card px-5 py-8 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-mk-action-tint text-cobalt-700">
              <MapPin className="h-6 w-6" aria-hidden="true" />
            </div>
            <p className="mx-auto mt-3 max-w-[38ch] text-[15px] leading-6 text-mk-soft">
              Você ainda não tem endereços salvos. Adicione um para agilizar seus próximos pedidos.
            </p>
            {mode === "closed" ? (
              <div className="mt-5">
                <button type="button" onClick={openCreate} className={BTN_PRIMARY}>
                  <Plus className="h-5 w-5" aria-hidden="true" />
                  Adicionar endereço
                </button>
              </div>
            ) : null}
          </div>
        ) : (
          <ul className="mt-5 grid gap-3.5 sm:grid-cols-2">
            {addresses.map((address) => {
              const title = addressTitle(address);
              const lines = addressLines(address);
              const isBusy = busyId === address.id;
              const askingDelete = confirmDeleteId === address.id;
              return (
                <li key={address.id} className="conta-card flex flex-col justify-between gap-4 p-4 sm:p-5">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-display text-[1.05rem] font-bold tracking-[-0.02em] text-mk-ink">{title}</h3>
                      {address.isDefault ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#e9f6ef] px-2.5 py-0.5 text-[12px] font-semibold text-mk-deal">
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                          Padrão
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-2 text-[14px] font-semibold text-mk-ink">{address.recipient}</p>
                    <div className="mt-1 space-y-0.5 text-[14px] leading-5 text-mk-soft">
                      {lines.map((line) => (
                        <p key={line}>{line}</p>
                      ))}
                      {address.phone ? <p className="tabular-nums">Telefone: {formatPhone(address.phone)}</p> : null}
                    </div>
                  </div>

                  {askingDelete ? (
                    <div className="rounded-[14px] border border-brick-600/25 bg-brick-50 p-3" role="region" aria-label={`Confirmar exclusão de ${title}`}>
                      <p className="text-[14px] font-semibold text-[#7a3318]">Excluir este endereço?</p>
                      <div className="mt-2.5 flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => void handleDelete(address)}
                          disabled={isBusy}
                          className={BTN_DANGER}
                        >
                          {isBusy ? <LoaderCircle className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" /> : null}
                          {isBusy ? "Excluindo..." : "Excluir"}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          disabled={isBusy}
                          className="inline-flex min-h-11 items-center justify-center rounded-[14px] bg-white px-4 text-[14px] font-semibold text-mk-ink hover:bg-mk-action-tint"
                        >
                          Cancelar
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-wrap gap-2 border-t border-mk-line pt-3">
                      {!address.isDefault ? (
                        <button
                          type="button"
                          onClick={() => void handleSetDefault(address)}
                          disabled={Boolean(busyId)}
                          className="inline-flex min-h-11 items-center gap-1.5 rounded-[12px] bg-mk-action-tint px-3.5 text-[13.5px] font-semibold text-cobalt-700 transition-colors hover:bg-[#d5e2ff] disabled:opacity-60"
                        >
                          {isBusy ? (
                            <LoaderCircle className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
                          ) : (
                            <Star className="h-4 w-4" aria-hidden="true" />
                          )}
                          Usar como padrão
                        </button>
                      ) : null}
                      <button
                        type="button"
                        onClick={() => openEdit(address)}
                        disabled={Boolean(busyId)}
                        className="inline-flex min-h-11 items-center gap-1.5 rounded-[12px] border border-mk-line bg-white px-3.5 text-[13.5px] font-semibold text-mk-ink transition-colors hover:bg-mk-action-tint hover:text-cobalt-700 disabled:opacity-60"
                      >
                        <Pencil className="h-4 w-4" aria-hidden="true" />
                        Editar
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(address.id)}
                        disabled={Boolean(busyId)}
                        className="inline-flex min-h-11 items-center gap-1.5 rounded-[12px] border border-mk-line bg-white px-3.5 text-[13.5px] font-semibold text-brick-600 transition-colors hover:bg-brick-50 disabled:opacity-60"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                        Excluir
                      </button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </Panel>
    </div>
  );
}
