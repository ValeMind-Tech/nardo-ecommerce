export interface PriceParts {
  /** "1.490" */
  reais: string;
  /** "00" */
  cents: string;
}

/** Separa um valor em reais e centavos no formato brasileiro, para o preço com centavos sobrescritos. */
export function priceParts(value: number): PriceParts {
  const [reais, cents] = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
    .format(value)
    .split(",");
  return { reais, cents };
}

export function offPct(price: number, compareAt?: number): number {
  return compareAt && compareAt > price ? Math.round(((compareAt - price) / compareAt) * 100) : 0;
}
