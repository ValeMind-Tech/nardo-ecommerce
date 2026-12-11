import { formatBRL } from "@/lib/catalog";
import { offPct, priceParts } from "@/lib/price";

const SIZES = {
  sm: { main: "text-xl", cents: "text-[11px]", old: "text-xs", off: "text-[13px]" },
  md: { main: "text-2xl", cents: "text-xs", old: "text-[13px]", off: "text-sm" },
  lg: { main: "text-[2.25rem]", cents: "text-base", old: "text-base", off: "text-lg" },
} as const;

/** Preço de marketplace: antigo riscado acima, valor com centavos sobrescritos, desconto em verde ao lado. */
export function Price({ value, compareAt, size = "md" }: { value: number; compareAt?: number; size?: keyof typeof SIZES }) {
  const s = SIZES[size];
  const { reais, cents } = priceParts(value);
  const off = offPct(value, compareAt);

  return (
    <div className="tabular-nums">
      {off > 0 ? (
        <s className={`block leading-tight text-mk-soft ${s.old}`}>
          <span className="sr-only">De </span>
          {formatBRL(compareAt!)}
        </s>
      ) : null}
      <p className="flex flex-wrap items-baseline gap-x-2 leading-none">
        <span className="sr-only">Por {formatBRL(value)}</span>
        <span aria-hidden="true" className={`font-normal text-mk-ink ${s.main}`}>
          R$ {reais}
          <sup className={`ml-0.5 align-[0.6em] ${s.cents}`}>{cents}</sup>
        </span>
        {off > 0 ? <span className={`font-medium text-mk-deal ${s.off}`}>{off}% OFF</span> : null}
      </p>
    </div>
  );
}
