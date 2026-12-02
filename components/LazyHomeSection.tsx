"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

type LazyHomeSectionProps = {
  children: ReactNode;
  /** Placeholder height before the section mounts (avoids layout jump). */
  minHeight: number;
  /** Start loading a bit before the section enters the viewport. */
  rootMargin?: string;
};

/**
 * Defers mounting home below-fold sections until they are near the viewport
 * so images/JS for Flash sale, Featured, FAQ, etc. are not fetched on first paint.
 */
export default function LazyHomeSection({
  children,
  minHeight,
  rootMargin = "280px 0px",
}: LazyHomeSectionProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (visible) return;
    const node = ref.current;
    if (!node) return;

    if (typeof IntersectionObserver === "undefined") {
      setVisible(true);
      return;
    }

    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          setVisible(true);
          io.disconnect();
        }
      },
      { rootMargin, threshold: 0.01 },
    );
    io.observe(node);
    return () => io.disconnect();
  }, [visible, rootMargin]);

  return (
    <div
      ref={ref}
      style={
        visible
          ? undefined
          : {
              minHeight,
              contentVisibility: "auto",
              containIntrinsicSize: `1px ${minHeight}px`,
            }
      }
    >
      {visible ? children : null}
    </div>
  );
}
