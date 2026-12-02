"use client";

import { useEffect, useState, type ComponentType } from "react";

type ToastProduct = {
  id: number;
  title: string;
  image: string;
  category: string;
};

type Props = {
  products: ToastProduct[];
};

/**
 * Loads purchase toasts after idle so their JS stays off the critical path.
 * Toast timing already starts ~4–8s later, so UI/behavior stays the same.
 */
export default function DeferredPurchaseNotification({ products }: Props) {
  const [Comp, setComp] = useState<ComponentType<Props> | null>(null);

  useEffect(() => {
    let cancelled = false;

    const load = () => {
      void import("@/components/PurchaseNotification").then((mod) => {
        if (!cancelled) setComp(() => mod.default);
      });
    };

    if (typeof window !== "undefined" && "requestIdleCallback" in window) {
      const id = window.requestIdleCallback(load, { timeout: 4000 });
      return () => {
        cancelled = true;
        window.cancelIdleCallback(id);
      };
    }

    const t = setTimeout(load, 2000);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, []);

  if (!Comp) return null;
  return <Comp products={products} />;
}
