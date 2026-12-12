"use client";

import React, { useEffect, useRef, useState } from "react";

const TWO_HOURS_MS = 2 * 60 * 60 * 1000;

function pad(n: number) {
  return String(n).padStart(2, "0");
}

function getEndMs(storageKey: string) {
  try {
    const raw = sessionStorage.getItem(storageKey);
    const saved = raw ? Number(raw) : NaN;
    if (Number.isFinite(saved) && saved > Date.now()) return saved;
  } catch {
    /* ignore */
  }
  const end = Date.now() + TWO_HOURS_MS;
  try {
    sessionStorage.setItem(storageKey, String(end));
  } catch {
    /* ignore */
  }
  return end;
}

/** Compact 2-hour sale urgency timer for product detail. */
export default function ProductSaleCountdown({
  productId,
}: {
  productId: number | string;
}) {
  const [remaining, setRemaining] = useState({
    hours: 2,
    minutes: 0,
    seconds: 0,
  });
  const endMsRef = useRef(0);

  useEffect(() => {
    const key = `hilyah-sale-2h-${productId}`;
    endMsRef.current = getEndMs(key);

    const tick = () => {
      let diff = endMsRef.current - Date.now();
      if (diff <= 0) {
        endMsRef.current = Date.now() + TWO_HOURS_MS;
        try {
          sessionStorage.setItem(key, String(endMsRef.current));
        } catch {
          /* ignore */
        }
        diff = TWO_HOURS_MS;
      }
      setRemaining({
        hours: Math.floor(diff / (1000 * 60 * 60)),
        minutes: Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60)),
        seconds: Math.floor((diff % (1000 * 60)) / 1000),
      });
    };

    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [productId]);

  return (
    <div
      className="flex w-full flex-wrap items-center justify-center gap-2 bg-[var(--leather)] px-3 py-2.5 text-sm text-[#faf9f7]"
      aria-live="polite"
    >
      <span className="text-xs font-semibold uppercase tracking-wide text-[#c9c2b8]">
        Sale ends in
      </span>
      <span className="font-display text-base font-bold tabular-nums">
        {pad(remaining.hours)}:{pad(remaining.minutes)}:{pad(remaining.seconds)}
      </span>
    </div>
  );
}
