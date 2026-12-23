/** Telefone só com dígitos, sem zeros à esquerda e sem o DDI 55. Null se não tiver dígitos suficientes. */
export function normalizePhone(raw: string): string | null {
  let digits = raw.replace(/\D/g, "").replace(/^0+/, "");
  if (digits.length < 10 || digits.length > 13) return null;
  if (digits.length > 11 && digits.startsWith("55")) digits = digits.slice(2);
  return digits.length >= 10 ? digits : null;
}
