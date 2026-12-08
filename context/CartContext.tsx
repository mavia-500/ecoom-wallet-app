"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { trackMetaEvent } from "@/lib/metaPixel";
import { trackTikTokEvent } from "@/lib/tiktokPixel";

export type CartItem = {
  id: number;
  title: string;
  image: string;
  color: string;
  price: number;
  discountedPrice: number;
  category: string;
  quantity: number;
};

type CartContextValue = {
  items: CartItem[];
  addItem: (item: Omit<CartItem, "quantity">, quantity?: number) => void;
  removeItem: (id: number, category: string) => void;
  updateQuantity: (id: number, category: string, quantity: number) => void;
  clearCart: () => void;
  totalItems: number;
  totalPrice: number;
  isReady: boolean;
  isCartOpen: boolean;
  openCart: () => void;
  closeCart: () => void;
};

const CartContext = createContext<CartContextValue | null>(null);
const STORAGE_KEY = "hilyah-cart-v1";

function itemKey(id: number, category: string) {
  return `${category}:${id}`;
}

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [isReady, setIsReady] = useState(false);
  const [isCartOpen, setIsCartOpen] = useState(false);

  const openCart = useCallback(() => setIsCartOpen(true), []);
  const closeCart = useCallback(() => setIsCartOpen(false), []);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as CartItem[];
        if (Array.isArray(parsed)) setItems(parsed);
      }
    } catch {
      // ignore corrupt storage
    } finally {
      setIsReady(true);
    }
  }, []);

  useEffect(() => {
    if (!isReady) return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  }, [items, isReady]);

  const addItem = useCallback(
    (item: Omit<CartItem, "quantity">, quantity = 1) => {
      setItems((prev) => {
        const key = itemKey(item.id, item.category);
        const existing = prev.find(
          (p) => itemKey(p.id, p.category) === key,
        );
        if (existing) {
          return prev.map((p) =>
            itemKey(p.id, p.category) === key
              ? { ...p, quantity: p.quantity + quantity }
              : p,
          );
        }
        return [...prev, { ...item, quantity }];
      });
      setIsCartOpen(true);

      // One AddToCart for every add path (detail, cards, home). Short eventID
      // bucket blocks double-click / remount duplicates without blocking later adds.
      const contentId = `${item.category}_${item.id}`;
      const unit = item.price - item.discountedPrice;
      const bucket = Math.floor(Date.now() / 2000);
      const cartParams = {
        content_ids: [contentId],
        content_type: "product",
        content_name: item.title,
        value: unit * quantity,
        currency: "PKR",
      };
      const cartEventId = `atc:${contentId}:${bucket}`;
      trackMetaEvent("AddToCart", cartParams, { eventID: cartEventId });
      trackTikTokEvent(
        "AddToCart",
        {
          contents: [
            {
              content_id: contentId,
              content_type: "product",
              content_name: item.title,
              content_category: item.category,
              price: unit,
              num_items: quantity,
            },
          ],
          value: unit * quantity,
          currency: "PKR",
        },
        { eventID: cartEventId },
      );
    },
    [],
  );

  const removeItem = useCallback((id: number, category: string) => {
    setItems((prev) =>
      prev.filter((p) => itemKey(p.id, p.category) !== itemKey(id, category)),
    );
  }, []);

  const updateQuantity = useCallback(
    (id: number, category: string, quantity: number) => {
      if (quantity <= 0) {
        removeItem(id, category);
        return;
      }
      setItems((prev) =>
        prev.map((p) =>
          itemKey(p.id, p.category) === itemKey(id, category)
            ? { ...p, quantity }
            : p,
        ),
      );
    },
    [removeItem],
  );

  const clearCart = useCallback(() => setItems([]), []);

  const totalItems = useMemo(
    () => items.reduce((sum, item) => sum + item.quantity, 0),
    [items],
  );

  const totalPrice = useMemo(
    () =>
      items.reduce(
        (sum, item) =>
          sum + (item.price - item.discountedPrice) * item.quantity,
        0,
      ),
    [items],
  );

  const value = useMemo(
    () => ({
      items,
      addItem,
      removeItem,
      updateQuantity,
      clearCart,
      totalItems,
      totalPrice,
      isReady,
      isCartOpen,
      openCart,
      closeCart,
    }),
    [
      items,
      addItem,
      removeItem,
      updateQuantity,
      clearCart,
      totalItems,
      totalPrice,
      isReady,
      isCartOpen,
      openCart,
      closeCart,
    ],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error("useCart must be used within CartProvider");
  }
  return ctx;
}
