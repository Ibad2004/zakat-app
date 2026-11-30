// Showing money and weights. Rupees are grouped as in 1,50,000.

export function formatRupees(paisas: number): string {
  // Net wealth is below zero when debts are larger than what is owned.
  if (paisas < 0) return `-${formatRupees(-paisas)}`;
  const whole = String(Math.floor(paisas / 100));
  const rest = paisas % 100;
  const head = whole.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ",");
  const grouped = head ? `${head},${whole.slice(-3)}` : whole;
  return `Rs ${grouped}${rest ? `.${String(rest).padStart(2, "0")}` : ""}`;
}

/** Up to the next whole rupee, in paisas. A whole rupee stays as it is. */
export function roundUpToRupee(paisas: number): number {
  const rest = paisas % 100;
  return rest === 0 ? paisas : paisas - rest + 100;
}

export function formatGrams(milligrams: number): string {
  const whole = Math.floor(milligrams / 1000);
  return `${whole}.${String(milligrams % 1000).padStart(3, "0")} g`;
}
