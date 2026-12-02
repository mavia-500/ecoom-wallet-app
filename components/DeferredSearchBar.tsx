"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { IconSearch } from "@/components/icons";

const SearchBar = dynamic(() => import("@/components/SearchBar"), {
  ssr: false,
});

type Props = {
  variant?: "icon" | "inline";
  onNavigate?: () => void;
  className?: string;
};

/**
 * Icon search: light button until hover/focus/click, then load SearchBar.
 * Inline search (mobile menu): load immediately since the menu is already open.
 */
export default function DeferredSearchBar({
  variant = "icon",
  onNavigate,
  className = "",
}: Props) {
  const [active, setActive] = useState(variant === "inline");
  const [startOpen, setStartOpen] = useState(false);

  // Warm the search chunk on idle (icon variant only).
  useEffect(() => {
    if (variant === "inline" || active) return;
    const prefetch = () => {
      void import("@/components/SearchBar");
    };
    if (typeof window !== "undefined" && "requestIdleCallback" in window) {
      const id = window.requestIdleCallback(prefetch, { timeout: 5000 });
      return () => window.cancelIdleCallback(id);
    }
    const t = setTimeout(prefetch, 3000);
    return () => clearTimeout(t);
  }, [variant, active]);

  if (!active) {
    return (
      <div className={className}>
        <button
          type="button"
          onMouseEnter={() => setActive(true)}
          onFocus={() => setActive(true)}
          onClick={() => {
            setStartOpen(true);
            setActive(true);
          }}
          className="inline-flex h-10 w-10 items-center justify-center rounded-md text-[var(--ink)] hover:bg-[var(--bg-deep)]"
          aria-label="Search products"
          aria-expanded={false}
        >
          <IconSearch className="h-6 w-6" />
        </button>
      </div>
    );
  }

  return (
    <SearchBar
      variant={variant}
      onNavigate={onNavigate}
      className={className}
      initialOpen={startOpen}
    />
  );
}
