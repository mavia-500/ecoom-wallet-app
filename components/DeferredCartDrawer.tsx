"use client";

import { useEffect, useState, type ComponentType } from "react";
import { useCart } from "@/context/CartContext";

/**
 * Prefetches the cart-drawer chunk on idle, but mounts it only after the cart
 * is opened at least once — keeps drawer JS off the first critical path.
 */
export default function DeferredCartDrawer() {
  const { isCartOpen } = useCart();
  const [Comp, setComp] = useState<ComponentType | null>(null);

  // Warm the chunk without mounting.
  useEffect(() => {
    const prefetch = () => {
      void import("@/components/CartDrawer");
    };

    if (typeof window !== "undefined" && "requestIdleCallback" in window) {
      const id = window.requestIdleCallback(prefetch, { timeout: 6000 });
      return () => window.cancelIdleCallback(id);
    }

    const t = setTimeout(prefetch, 3500);
    return () => clearTimeout(t);
  }, []);

  // Mount on first open; keep mounted afterward (drawer returns null when closed).
  useEffect(() => {
    if (!isCartOpen || Comp) return;
    let cancelled = false;
    void import("@/components/CartDrawer").then((mod) => {
      if (!cancelled) setComp(() => mod.default);
    });
    return () => {
      cancelled = true;
    };
  }, [isCartOpen, Comp]);

  if (!Comp) return null;
  return <Comp />;
}
