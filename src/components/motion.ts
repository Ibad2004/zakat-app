"use client";

// Motion is used in a few places only: the Home hero, the Result amount and
// bars, and the amount on the live panel. A person who asks their device for
// less motion sees the final state straight away.
import { useEffect, useRef, useState, useSyncExternalStore } from "react";

export const REDUCE_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

function query(): MediaQueryList | null {
  try {
    return window.matchMedia?.(REDUCE_MOTION_QUERY) ?? null;
  } catch {
    return null;
  }
}

export function prefersReducedMotion(): boolean {
  return query()?.matches === true;
}

function subscribe(listener: () => void): () => void {
  const media = query();
  media?.addEventListener?.("change", listener);
  return () => media?.removeEventListener?.("change", listener);
}

/** True when the device asks for less motion. The server assumes it does, so nothing moves before the page runs. */
export function useReducedMotion(): boolean {
  return useSyncExternalStore(subscribe, prefersReducedMotion, () => true);
}

const ease = (share: number) => 1 - (1 - share) ** 3;

/**
 * A number that rolls to its new value. With `fromZero` it counts up once when
 * it first appears; otherwise it rolls only when the value changes. Under
 * reduced motion it is always the value itself.
 */
export function useRolling(
  value: number,
  { fromZero = false, duration = 700 }: { fromZero?: boolean; duration?: number } = {},
): number {
  const reduced = useReducedMotion();
  // Counting up starts from zero; it is skipped (see the return) under reduced motion.
  const [shown, setShown] = useState(fromZero ? 0 : value);
  const shownRef = useRef(shown);

  useEffect(() => {
    // Nothing is animated: the final value is shown at once (see the return below).
    if (reduced || typeof requestAnimationFrame !== "function") {
      shownRef.current = value;
      return;
    }
    const from = shownRef.current;
    if (from === value) return;
    const start = performance.now();
    let frame = 0;
    const step = (now: number) => {
      const share = Math.min(1, (now - start) / duration);
      const next = Math.round(from + (value - from) * ease(share));
      shownRef.current = next;
      setShown(next);
      if (share < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [value, reduced, duration]);

  return reduced || typeof requestAnimationFrame !== "function" ? value : shown;
}
