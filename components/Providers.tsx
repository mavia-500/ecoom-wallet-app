"use client";

import { CartProvider } from "@/context/CartContext";
import DeferredCartDrawer from "@/components/DeferredCartDrawer";

export default function Providers({ children }: { children: React.ReactNode }) {
  return (
    <CartProvider>
      {children}
      <DeferredCartDrawer />
    </CartProvider>
  );
}
