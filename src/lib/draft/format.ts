// Showing money and weights. Rupees are grouped as in 1,50,000.

export function formatRupees(paisas: number): string {
  const whole = String(Math.floor(paisas / 100));
  const rest = paisas % 100;
  const head = whole.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ",");
  const grouped = head ? `${head},${whole.slice(-3)}` : whole;
  return `Rs ${grouped}${rest ? `.${String(rest).padStart(2, "0")}` : ""}`;
}

export function formatGrams(milligrams: number): string {
  const whole = Math.floor(milligrams / 1000);
  return `${whole}.${String(milligrams % 1000).padStart(3, "0")} g`;
}
