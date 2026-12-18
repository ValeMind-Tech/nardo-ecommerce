import { randomUUID } from "node:crypto";
import { z } from "zod";
import { getDb } from "./db.ts";
import { normalizePhone } from "./phone.ts";

/** Quantos endereços cada cliente pode guardar. */
export const MAX_ADDRESSES = 10;

export const UFS = [
  "AC", "AL", "AP", "AM", "BA", "CE", "DF", "ES", "GO", "MA", "MT", "MS", "MG", "PA",
  "PB", "PR", "PE", "PI", "RJ", "RN", "RS", "RO", "RR", "SC", "SP", "SE", "TO",
] as const;

// Sem < >, sem caracteres de controle e sem marcas de direção do texto: o endereço pode ir parar em e-mails e PDFs.
// eslint-disable-next-line no-control-regex
const FORBIDDEN = /[\u0000-\u001f\u007f<>\u200e\u200f\u202a-\u202e\u2066-\u2069]/;
const clean = (value: string) => !FORBIDDEN.test(value);
const CLEAN_MESSAGE = "Use só letras, números e pontuação comum (sem < ou >).";
const text = (min: number, max: number, message: string) => z.string().trim().min(min, message).max(max, message).refine(clean, CLEAN_MESSAGE);
const optionalText = (max: number, message: string) => z.string().trim().max(max, message).refine(clean, CLEAN_MESSAGE).optional().default("");

export const addressSchema = z.object({
  label: optionalText(40, "O apelido pode ter até 40 letras."),
  recipient: text(2, 120, "Informe o nome de quem recebe."),
  phone: z
    .string()
    .trim()
    .max(30, "Telefone inválido.")
    .optional()
    .default("")
    .transform((value, ctx) => {
      if (!value) return "";
      const normalized = normalizePhone(value);
      if (!normalized) {
        ctx.addIssue({ code: "custom", message: "Informe o telefone com DDD (10 ou 11 números)." });
        return z.NEVER;
      }
      return normalized;
    }),
  zip: z
    .string()
    .trim()
    .max(12, "CEP inválido.")
    .transform((value, ctx) => {
      const digits = value.replace(/\D/g, "");
      if (digits.length !== 8) {
        ctx.addIssue({ code: "custom", message: "Informe o CEP com 8 números." });
        return z.NEVER;
      }
      return digits;
    }),
  street: text(2, 160, "Informe a rua."),
  number: optionalText(20, "O número pode ter até 20 caracteres."),
  complement: optionalText(80, "O complemento pode ter até 80 caracteres."),
  district: optionalText(80, "O bairro pode ter até 80 caracteres."),
  city: text(2, 80, "Informe a cidade."),
  state: z
    .string()
    .trim()
    .transform((value) => value.toUpperCase())
    .refine((value) => (UFS as readonly string[]).includes(value), "Informe a sigla do estado, como MG."),
  isDefault: z.boolean().optional().default(false),
});

export type AddressInput = z.output<typeof addressSchema>;

export interface CustomerAddress {
  id: string;
  label: string;
  recipient: string;
  phone: string;
  zip: string;
  street: string;
  number: string;
  complement: string;
  district: string;
  city: string;
  state: string;
  isDefault: boolean;
  createdAt: number;
  updatedAt: number;
}

interface Row {
  id: string;
  label: string;
  recipient: string;
  phone: string;
  zip: string;
  street: string;
  number: string;
  complement: string;
  district: string;
  city: string;
  state: string;
  is_default: number;
  created_at: number;
  updated_at: number;
}

function toAddress(row: Row): CustomerAddress {
  return {
    id: row.id,
    label: row.label,
    recipient: row.recipient,
    phone: row.phone,
    zip: row.zip,
    street: row.street,
    number: row.number,
    complement: row.complement,
    district: row.district,
    city: row.city,
    state: row.state,
    isDefault: row.is_default === 1,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/** O padrão vem primeiro; depois os mais recentes. */
export function listAddresses(customerId: string): CustomerAddress[] {
  const rows = getDb()
    .prepare("SELECT * FROM customer_addresses WHERE customer_id = ? ORDER BY is_default DESC, created_at DESC, id")
    .all(customerId) as Row[];
  return rows.map(toAddress);
}

/** O cliente vem sempre da sessão. Endereço de outro cliente é tratado como inexistente (null). */
export function getAddress(customerId: string, id: string): CustomerAddress | null {
  if (typeof id !== "string" || id.length > 64) return null;
  const row = getDb().prepare("SELECT * FROM customer_addresses WHERE id = ? AND customer_id = ?").get(id, customerId) as Row | undefined;
  return row ? toAddress(row) : null;
}

export type CreateAddressResult = { ok: true; address: CustomerAddress } | { ok: false; reason: "limit" };

/** O primeiro endereço vira o padrão. Pedir padrão troca o anterior na mesma transação. */
export function createAddress(customerId: string, input: AddressInput, now = Date.now()): CreateAddressResult {
  const db = getDb();
  const id = randomUUID();
  const result = db.transaction((): CreateAddressResult => {
    const count = (db.prepare("SELECT COUNT(*) AS c FROM customer_addresses WHERE customer_id = ?").get(customerId) as { c: number }).c;
    if (count >= MAX_ADDRESSES) return { ok: false, reason: "limit" };
    const makeDefault = input.isDefault || count === 0;
    if (makeDefault) db.prepare("UPDATE customer_addresses SET is_default = 0 WHERE customer_id = ? AND is_default = 1").run(customerId);
    db.prepare(
      `INSERT INTO customer_addresses
        (id, customer_id, label, recipient, phone, zip, street, number, complement, district, city, state, is_default, created_at, updated_at)
       VALUES (@id, @customerId, @label, @recipient, @phone, @zip, @street, @number, @complement, @district, @city, @state, @isDefault, @now, @now)`,
    ).run({
      id,
      customerId,
      label: input.label,
      recipient: input.recipient,
      phone: input.phone,
      zip: input.zip,
      street: input.street,
      number: input.number,
      complement: input.complement,
      district: input.district,
      city: input.city,
      state: input.state,
      isDefault: makeDefault ? 1 : 0,
      now,
    });
    return { ok: true, address: getAddress(customerId, id)! };
  })();
  return result;
}

/** Edita os campos. isDefault=true torna este o padrão; false não tira o padrão (escolha outro para trocar). */
export function updateAddress(customerId: string, id: string, input: AddressInput, now = Date.now()): CustomerAddress | null {
  const db = getDb();
  return db.transaction(() => {
    if (!getAddress(customerId, id)) return null;
    if (input.isDefault) db.prepare("UPDATE customer_addresses SET is_default = 0 WHERE customer_id = ? AND is_default = 1 AND id <> ?").run(customerId, id);
    db.prepare(
      `UPDATE customer_addresses SET
         label = @label, recipient = @recipient, phone = @phone, zip = @zip, street = @street, number = @number,
         complement = @complement, district = @district, city = @city, state = @state,
         is_default = CASE WHEN @isDefault = 1 THEN 1 ELSE is_default END,
         updated_at = @now
       WHERE id = @id AND customer_id = @customerId`,
    ).run({
      id,
      customerId,
      label: input.label,
      recipient: input.recipient,
      phone: input.phone,
      zip: input.zip,
      street: input.street,
      number: input.number,
      complement: input.complement,
      district: input.district,
      city: input.city,
      state: input.state,
      isDefault: input.isDefault ? 1 : 0,
      now,
    });
    return getAddress(customerId, id);
  })();
}

export function setDefaultAddress(customerId: string, id: string, now = Date.now()): CustomerAddress | null {
  const db = getDb();
  return db.transaction(() => {
    if (!getAddress(customerId, id)) return null;
    db.prepare("UPDATE customer_addresses SET is_default = 0 WHERE customer_id = ? AND is_default = 1 AND id <> ?").run(customerId, id);
    db.prepare("UPDATE customer_addresses SET is_default = 1, updated_at = ? WHERE id = ? AND customer_id = ?").run(now, id, customerId);
    return getAddress(customerId, id);
  })();
}

/**
 * Exclui o endereço. Se era o padrão e sobrou algum, o mais recente passa a ser o padrão.
 * Se não sobrou nenhum, o cliente fica sem endereços (e o próximo vira padrão).
 */
export function deleteAddress(customerId: string, id: string, now = Date.now()): boolean {
  const db = getDb();
  return db.transaction(() => {
    const current = getAddress(customerId, id);
    if (!current) return false;
    db.prepare("DELETE FROM customer_addresses WHERE id = ? AND customer_id = ?").run(id, customerId);
    if (current.isDefault) {
      const next = db
        .prepare("SELECT id FROM customer_addresses WHERE customer_id = ? ORDER BY created_at DESC, id LIMIT 1")
        .get(customerId) as { id: string } | undefined;
      if (next) db.prepare("UPDATE customer_addresses SET is_default = 1, updated_at = ? WHERE id = ?").run(now, next.id);
    }
    return true;
  })();
}

/** Texto do endereço para gravar no pedido (só como dado, igual ao campo livre do checkout). */
export function addressLine(address: CustomerAddress): string {
  const street = [address.street, address.number].filter(Boolean).join(", ");
  const parts = [street, address.complement, address.district].filter(Boolean).join(" - ");
  const zip = `${address.zip.slice(0, 5)}-${address.zip.slice(5)}`;
  return `${parts} (CEP ${zip})`.slice(0, 240);
}

export function addressCity(address: CustomerAddress): string {
  return `${address.city}/${address.state}`.slice(0, 120);
}
