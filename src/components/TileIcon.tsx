// Simple line icons for the tiles. Decorative: each tile also has its name.
import type { ReactNode } from "react";
import type { AssetStepId } from "@/lib/draft/draft";

const PATHS: Record<AssetStepId, ReactNode> = {
  // Banknote
  cash: (
    <>
      <rect x="3" y="7" width="18" height="10" rx="1.5" />
      <circle cx="12" cy="12" r="2.5" />
    </>
  ),
  // Bank building
  bank: (
    <>
      <path d="M3 10 12 4l9 6" />
      <path d="M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 20h18" />
    </>
  ),
  // Gold bar
  gold: (
    <>
      <path d="M3 17 6 9h12l3 8Z" />
      <path d="M9 13h6" />
    </>
  ),
  // Silver coin
  silver: (
    <>
      <circle cx="12" cy="12" r="8" />
      <path d="M12 8v8M9.5 10.5h5" />
    </>
  ),
  // Box of goods
  "business-stock": (
    <>
      <path d="M4 8 12 4l8 4v8l-8 4-8-4Z" />
      <path d="m4 8 8 4 8-4M12 12v8" />
    </>
  ),
  // Rising chart
  shares: (
    <>
      <path d="M4 4v16h16" />
      <path d="m7 15 4-4 3 3 5-6" />
    </>
  ),
  // Land plot
  plots: (
    <>
      <path d="M4 18 8 6h8l4 12Z" />
      <path d="M6 12h12" />
    </>
  ),
  // People in a circle
  committee: (
    <>
      <circle cx="9" cy="9" r="3" />
      <circle cx="17" cy="10" r="2.5" />
      <path d="M3 19c0-3 2.5-5 6-5s6 2 6 5M15 15c3 0 6 1.5 6 4" />
    </>
  ),
  // An arrow coming back
  "money-owed": (
    <>
      <path d="M4 12h12M12 7l5 5-5 5" />
      <path d="M20 5v14" />
    </>
  ),
  // Safe
  "provident-fund": (
    <>
      <rect x="4" y="5" width="16" height="14" rx="2" />
      <circle cx="12" cy="12" r="3" />
      <path d="M12 9v1M12 14v1" />
    </>
  ),
  // Document with lines
  debts: (
    <>
      <path d="M7 3h8l4 4v14H7Z" />
      <path d="M15 3v4h4M10 12h6M10 16h6" />
    </>
  ),
  // Percent sign
  "bank-deduction": (
    <>
      <path d="M18 6 6 18" />
      <circle cx="7.5" cy="7.5" r="2.5" />
      <circle cx="16.5" cy="16.5" r="2.5" />
    </>
  ),
};

export function TileIcon({ id }: { id: AssetStepId }) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      width="28"
      height="28"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {PATHS[id]}
    </svg>
  );
}

export function TickIcon() {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      width="20"
      height="20"
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="m4 10.5 4 4 8-9" />
    </svg>
  );
}
