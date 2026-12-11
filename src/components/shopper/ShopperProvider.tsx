"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

const STORAGE_KEY = "nv_shopper_v1";
const MAX_VIEWED = 12;
const MAX_ORDERS = 5;

export interface PastOrderLine {
  productId: string;
  variant: string;
  quantity: number;
}

export interface PastOrder {
  at: number;
  lines: PastOrderLine[];
}

interface ShopperState {
  /** Mais recente primeiro. */
  viewed: string[];
  saved: string[];
  orders: PastOrder[];
}

const EMPTY: ShopperState = { viewed: [], saved: [], orders: [] };

function isStringArray(v: unknown): v is string[] {
  return Array.isArray(v) && v.every((x) => typeof x === "string");
}

function parseOrders(v: unknown): PastOrder[] {
  if (!Array.isArray(v)) return [];
  return v.flatMap((o) => {
    if (typeof o?.at !== "number" || !Array.isArray(o?.lines)) return [];
    const lines = o.lines.filter(
      (l: PastOrderLine) =>
        typeof l?.productId === "string" && typeof l?.variant === "string" && Number.isInteger(l?.quantity) && l.quantity > 0,
    );
    return lines.length ? [{ at: o.at, lines }] : [];
  });
}

function parseState(raw: string | null): ShopperState {
  if (!raw) return EMPTY;
  try {
    const v = JSON.parse(raw);
    return {
      viewed: isStringArray(v?.viewed) ? v.viewed.slice(0, MAX_VIEWED) : [],
      saved: isStringArray(v?.saved) ? v.saved : [],
      orders: parseOrders(v?.orders).slice(0, MAX_ORDERS),
    };
  } catch {
    return EMPTY;
  }
}

interface ShopperContextValue extends ShopperState {
  hydrated: boolean;
  recordView: (productId: string) => void;
  toggleSaved: (productId: string) => void;
  recordOrder: (lines: PastOrderLine[]) => void;
}

const ShopperContext = createContext<ShopperContextValue | null>(null);

export function ShopperProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<ShopperState>(EMPTY);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      setState(parseState(window.localStorage.getItem(STORAGE_KEY)));
    } finally {
      setHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Sem espaço ou modo privado: os sinais ficam só nesta visita.
    }
  }, [state, hydrated]);

  const recordView = useCallback((id: string) => {
    setState((s) => (s.viewed[0] === id ? s : { ...s, viewed: [id, ...s.viewed.filter((v) => v !== id)].slice(0, MAX_VIEWED) }));
  }, []);

  const toggleSaved = useCallback((id: string) => {
    setState((s) => ({ ...s, saved: s.saved.includes(id) ? s.saved.filter((v) => v !== id) : [id, ...s.saved] }));
  }, []);

  const recordOrder = useCallback((lines: PastOrderLine[]) => {
    if (!lines.length) return;
    setState((s) => ({ ...s, orders: [{ at: Date.now(), lines }, ...s.orders].slice(0, MAX_ORDERS) }));
  }, []);

  const value = useMemo(
    () => ({ ...state, hydrated, recordView, toggleSaved, recordOrder }),
    [state, hydrated, recordView, toggleSaved, recordOrder],
  );

  return <ShopperContext.Provider value={value}>{children}</ShopperContext.Provider>;
}

export function useShopper(): ShopperContextValue {
  const ctx = useContext(ShopperContext);
  if (!ctx) throw new Error("useShopper must be used within ShopperProvider");
  return ctx;
}

/** Registra a visita quando a página de produto monta. */
export function RecordView({ productId }: { productId: string }) {
  const { recordView, hydrated } = useShopper();
  useEffect(() => {
    if (hydrated) recordView(productId);
  }, [hydrated, productId, recordView]);
  return null;
}
