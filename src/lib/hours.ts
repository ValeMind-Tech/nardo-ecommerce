/** Horário da loja física, por dia da semana (0 = domingo), em horas cheias no fuso de Aparecida. */
export const OPENING_HOURS: ReadonlyArray<{ open: number; close: number }> = [
  { open: 8, close: 14 },
  { open: 8, close: 17 },
  { open: 8, close: 17 },
  { open: 8, close: 17 },
  { open: 8, close: 17 },
  { open: 8, close: 17 },
  { open: 8, close: 17 },
];

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** Dia da semana e hora decimal no fuso de São Paulo, independente do fuso do aparelho. */
export function saoPauloClock(now: Date): { day: number; hour: number } {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Sao_Paulo",
    weekday: "short",
    hour: "numeric",
    minute: "numeric",
    hourCycle: "h23",
  }).formatToParts(now);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "0";
  return { day: WEEKDAYS.indexOf(get("weekday")), hour: Number(get("hour")) + Number(get("minute")) / 60 };
}

export interface StoreStatus {
  open: boolean;
  label: string;
}

export function storeStatus(now: Date): StoreStatus {
  const { day, hour } = saoPauloClock(now);
  const today = OPENING_HOURS[day];
  if (hour >= today.open && hour < today.close) {
    return { open: true, label: `Aberta agora · fecha às ${today.close}h` };
  }
  if (hour < today.open) {
    return { open: false, label: `Fechada · abre hoje às ${today.open}h` };
  }
  const tomorrow = OPENING_HOURS[(day + 1) % 7];
  return { open: false, label: `Fechada · abre amanhã às ${tomorrow.open}h` };
}
