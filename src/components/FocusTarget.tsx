"use client";

// When the Rules & Sources page is opened at a rule (/rules#rule-2-4), this
// scrolls to that rule and moves keyboard focus to it, so a screen reader reads
// it and Tab goes on from there. It does the same when the address's # part
// changes on the page, such as from the contents list.
import { useEffect } from "react";

export function focusHashTarget(hash: string): HTMLElement | null {
  if (hash.length < 2) return null;
  let id: string;
  try {
    id = decodeURIComponent(hash.slice(1));
  } catch {
    return null;
  }
  const target = document.getElementById(id);
  if (!target) return null;
  // A heading, paragraph or table row is not focusable by itself.
  if (!target.hasAttribute("tabindex")) target.setAttribute("tabindex", "-1");
  target.scrollIntoView?.({ block: "start" });
  target.focus({ preventScroll: true });
  return target;
}

export function FocusTarget() {
  useEffect(() => {
    const go = () => focusHashTarget(window.location.hash);
    // After the page has been laid out, so the scroll lands in the right place.
    const frame = requestAnimationFrame(go);
    window.addEventListener("hashchange", go);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("hashchange", go);
    };
  }, []);
  return null;
}
