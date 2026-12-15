import { formatBRL } from "@/lib/catalog";

export interface ChartPoint {
  date: string;
  label: string;
  orders: number;
  revenue: number;
}

function niceMax(value: number): number {
  if (value <= 0) return 4;
  const rough = value / 4;
  const magnitude = 10 ** Math.floor(Math.log10(rough));
  const normalized = rough / magnitude;
  const step = normalized <= 1 ? 1 : normalized <= 2 ? 2 : normalized <= 2.5 ? 2.5 : normalized <= 5 ? 5 : 10;
  return step * magnitude * 4;
}

/** Pedidos são contagens inteiras: o eixo precisa de marcas inteiras, sem "1, 1, 2, 2". */
function niceMaxOrders(value: number): number {
  if (value <= 4) return 4;
  const rough = value / 4;
  const magnitude = 10 ** Math.floor(Math.log10(rough));
  const normalized = rough / magnitude;
  const step = normalized <= 1 ? 1 : normalized <= 2 ? 2 : normalized <= 5 ? 5 : 10;
  return step * magnitude * 4;
}

function shortMoney(value: number): string {
  if (value >= 1000) {
    const thousands = value / 1000;
    return `R$ ${thousands.toFixed(thousands >= 10 ? 0 : 1).replace(".", ",")}k`;
  }
  return `R$ ${Math.round(value)}`;
}

/**
 * Gráfico de área em SVG puro: renderiza no servidor, sem dependências nem JavaScript no cliente.
 * A versão compacta usa outra escala para continuar legível no celular.
 */
export function SalesChart({
  data,
  metric,
  compact = false,
}: {
  data: ChartPoint[];
  metric: "revenue" | "orders";
  compact?: boolean;
}) {
  const WIDTH = compact ? 360 : 720;
  const HEIGHT = compact ? 214 : 240;
  const LEFT = compact ? 46 : 58;
  const RIGHT = compact ? 10 : 16;
  const TOP = compact ? 14 : 18;
  const BOTTOM = compact ? 30 : 30;
  const PLOT_W = WIDTH - LEFT - RIGHT;
  const PLOT_H = HEIGHT - TOP - BOTTOM;

  const period = data.length;
  const values = data.map((point) => (metric === "revenue" ? point.revenue : point.orders));
  const max = metric === "orders" ? niceMaxOrders(Math.max(0, ...values)) : niceMax(Math.max(0, ...values));
  const total = values.reduce((sum, value) => sum + value, 0);
  const hasData = total > 0 && data.length > 0;

  const points = data.map((point, index) => ({
    ...point,
    index,
    x: LEFT + (data.length <= 1 ? PLOT_W / 2 : (index / (data.length - 1)) * PLOT_W),
    y: TOP + (1 - values[index] / max) * PLOT_H,
  }));

  const baseline = TOP + PLOT_H;
  const line = points.map((point, index) => `${index === 0 ? "M" : "L"} ${point.x.toFixed(1)} ${point.y.toFixed(1)}`).join(" ");
  const area = hasData
    ? `${line} L ${points[points.length - 1].x.toFixed(1)} ${baseline} L ${points[0].x.toFixed(1)} ${baseline} Z`
    : "";

  const ticks = [0, 0.25, 0.5, 0.75, 1].map((fraction) => ({
    value: max * fraction,
    y: TOP + (1 - fraction) * PLOT_H,
  }));

  const labelEvery = Math.max(1, Math.ceil((data.length - 1) / (compact ? 3 : 6)));
  const labelIndexes = new Set<number>();
  for (let index = 0; index < data.length; index += labelEvery) labelIndexes.add(index);
  if (data.length > 0) labelIndexes.add(data.length - 1);

  const unit = metric === "revenue" ? "faturamento" : "pedidos";
  const fillId = `sales-fill-${metric}${compact ? "-compact" : ""}`;
  const describe = (point: ChartPoint) =>
    `${point.label}: ${metric === "revenue" ? formatBRL(point.revenue) : `${point.orders} ${point.orders === 1 ? "pedido" : "pedidos"}`}`;

  return (
    <svg
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      className="h-auto w-full"
      role="img"
      aria-label={`Gráfico de ${unit} nos últimos ${period} dias`}
    >
      <defs>
        <linearGradient id={fillId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#1f4fd1" stopOpacity="0.26" />
          <stop offset="100%" stopColor="#1f4fd1" stopOpacity="0.02" />
        </linearGradient>
      </defs>

      {ticks.map((tick) => (
        <g key={tick.y}>
          <line
            x1={LEFT}
            x2={WIDTH - RIGHT}
            y1={tick.y}
            y2={tick.y}
            stroke="#e5e5e5"
            strokeDasharray={tick.value === 0 ? undefined : "3 4"}
          />
          <text
            x={LEFT - 6}
            y={tick.y + 3.5}
            textAnchor="end"
            fontSize="10"
            fill="#666666"
            style={{ fontVariantNumeric: "tabular-nums" }}
          >
            {metric === "revenue" ? shortMoney(tick.value) : Math.round(tick.value)}
          </text>
        </g>
      ))}

      {hasData ? (
        <>
          <path d={area} fill={`url(#${fillId})`} />
          <path
            d={line}
            fill="none"
            stroke="#1f4fd1"
            strokeWidth={compact ? 2 : 2.5}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {points.map((point) =>
            values[point.index] > 0 ? (
              <circle
                key={point.date}
                cx={point.x}
                cy={point.y}
                r={point.index === points.length - 1 ? 4 : 3}
                fill="#ffffff"
                stroke="#1f4fd1"
                strokeWidth="2"
              >
                <title>{describe(point)}</title>
              </circle>
            ) : null,
          )}
          {points.map((point) => (
            <rect
              key={`hit-${point.date}`}
              x={point.x - PLOT_W / (Math.max(1, points.length - 1) * 2)}
              y={TOP}
              width={Math.max(8, PLOT_W / Math.max(1, points.length - 1))}
              height={PLOT_H}
              fill="transparent"
            >
              <title>{describe(point)}</title>
            </rect>
          ))}
        </>
      ) : (
        <text x={LEFT + PLOT_W / 2} y={TOP + PLOT_H / 2} textAnchor="middle" fontSize="12" fill="#666666">
          Sem pedidos neste período
        </text>
      )}

      {[...labelIndexes]
        .sort((a, b) => a - b)
        .map((index) => (
          <text
            key={data[index]?.date ?? index}
            x={points[index]?.x ?? LEFT}
            y={HEIGHT - 7}
            textAnchor={index === 0 ? "start" : index === data.length - 1 ? "end" : "middle"}
            fontSize="10"
            fill="#666666"
            style={{ fontVariantNumeric: "tabular-nums" }}
          >
            {data[index]?.label}
          </text>
        ))}
    </svg>
  );
}
