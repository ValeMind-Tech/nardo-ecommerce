"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { Product } from "@/lib/catalog-types";
import type { CartItem } from "@/lib/whatsapp";
import { useCatalog } from "@/components/catalog/CatalogProvider";
import { MAX_ITEM_QTY, reconcileCart } from "@/lib/cart";

const STORAGE_KEY = "nv_atacado_cart_v1";

interface CartContextValue {
  items: CartItem[];
  /** Itens salvos que saíram da loja ou ficaram sem estoque: não entram no total nem no pedido. */
  unavailable: CartItem[];
  dismissUnavailable: () => void;
  isOpen: boolean;
  hydrated: boolean;
  totalUnits: number;
  subtotal: number;
  openCart: () => void;
  closeCart: () => void;
  addItem: (product: Product, variant: string, quantity?: number) => void;
  updateQuantity: (productId: string, variant: string, quantity: number) => void;
  removeItem: (productId: string, variant: string) => void;
  clearCart: () => void;
}

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const { products } = useCatalog();
  const [stored, setItems] = useState<CartItem[]>([]);
  const { items, unavailable } = useMemo(() => reconcileCart(stored, products), [stored, products]);
  const [isOpen, setIsOpen] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as unknown;
        if (Array.isArray(parsed)) {
          setItems(parsed as CartItem[]);
        }
      }
    } catch {
      // Ignore malformed storage entries
    } finally {
      setHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(stored));
    } catch {
      // Ignore storage quota errors
    }
  }, [stored, hydrated]);

  const openCart = useCallback(() => setIsOpen(true), []);
  const closeCart = useCallback(() => setIsOpen(false), []);

  const addItem = useCallback((product: Product, variant: string, quantity = 1) => {
    const qty = Math.min(MAX_ITEM_QTY, Math.max(1, quantity));
    setItems((prev) => {
      const idx = prev.findIndex(
        (item) => item.productId === product.id && item.variant === variant,
      );
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], quantity: Math.min(MAX_ITEM_QTY, next[idx].quantity + qty) };
        return next;
      }
      return [
        ...prev,
        {
          productId: product.id,
          slug: product.slug,
          sku: product.sku,
          name: product.name,
          price: product.price,
          image: product.image,
          variant,
          quantity: qty,
        },
      ];
    });
    setIsOpen(true);
  }, []);

  const updateQuantity = useCallback((productId: string, variant: string, quantity: number) => {
    setItems((prev) => {
      if (quantity <= 0) {
        return prev.filter((item) => !(item.productId === productId && item.variant === variant));
      }
      return prev.map((item) =>
        item.productId === productId && item.variant === variant
          ? { ...item, quantity: Math.min(MAX_ITEM_QTY, quantity) }
          : item,
      );
    });
  }, []);

  const removeItem = useCallback((productId: string, variant: string) => {
    setItems((prev) =>
      prev.filter((item) => !(item.productId === productId && item.variant === variant)),
    );
  }, []);

  const clearCart = useCallback(() => {
    setItems([]);
  }, []);

  const dismissUnavailable = useCallback(() => {
    setItems((prev) => reconcileCart(prev, products).items);
  }, [products]);

  const totalUnits = useMemo(
    () => items.reduce((sum, item) => sum + item.quantity, 0),
    [items],
  );

  const subtotal = useMemo(
    () => Math.round(items.reduce((sum, item) => sum + item.price * item.quantity, 0) * 100) / 100,
    [items],
  );

  const value = useMemo<CartContextValue>(
    () => ({
      items,
      unavailable,
      dismissUnavailable,
      isOpen,
      hydrated,
      totalUnits,
      subtotal,
      openCart,
      closeCart,
      addItem,
      updateQuantity,
      removeItem,
      clearCart,
    }),
    [
      items,
      unavailable,
      dismissUnavailable,
      isOpen,
      hydrated,
      totalUnits,
      subtotal,
      openCart,
      closeCart,
      addItem,
      updateQuantity,
      removeItem,
      clearCart,
    ],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error("useCart must be used within CartProvider");
  }
  return ctx;
}
