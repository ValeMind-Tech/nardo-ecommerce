/**
 * Lê um número digitado no padrão brasileiro: "1.500", "1.500,00", "R$ 49,90" ou "49.90".
 * Vazio devolve undefined; texto que não é um número devolve NaN, para o formulário mostrar o erro.
 */
export function parseBrNumber(input: string): number | undefined {
  const raw = input.replace(/R\$/i, "").replace(/\s/g, "");
  if (!raw) return undefined;
  if (/^[1-9]\d{0,2}(\.\d{3})+(,\d+)?$/.test(raw)) return Number(raw.replace(/\./g, "").replace(",", "."));
  return /^\d+([.,]\d+)?$/.test(raw) ? Number(raw.replace(",", ".")) : Number.NaN;
}
