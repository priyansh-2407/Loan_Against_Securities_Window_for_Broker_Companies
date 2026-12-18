/**
 * Money formatting in the Indian numbering system.
 * ₹1,25,000 (lakh grouping), and short forms ₹50k, ₹2.5L, ₹1.2Cr for chips and headlines.
 */

const LAKH = 1_00_000;
const CRORE = 1_00_00_000;

/** Full amount with Indian grouping: 125000 → "₹1,25,000". Rounds to whole rupees unless decimals > 0. */
export function formatINR(amount: number, decimals = 0): string {
  const sign = amount < 0 ? "−" : "";
  const abs = Math.abs(amount);
  const text = new Intl.NumberFormat("en-IN", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(abs);
  // Avoid showing "−₹0" for tiny negatives that round to zero.
  if (Number(text.replace(/,/g, "")) === 0) return `₹${text}`;
  return `${sign}₹${text}`;
}

/** Keep at most `max` decimals and drop trailing zeros: 2.50 → "2.5", 1.00 → "1". */
function trim(n: number, max: number): string {
  return String(Number(n.toFixed(max)));
}

/** Short form: 50000 → "₹50k", 250000 → "₹2.5L", 12000000 → "₹1.2Cr". Below ₹1,000 shows the full amount. */
export function formatINRShort(amount: number): string {
  const sign = amount < 0 ? "−" : "";
  const abs = Math.abs(amount);
  if (abs >= CRORE) return `${sign}₹${trim(abs / CRORE, 2)}Cr`;
  if (abs >= LAKH) return `${sign}₹${trim(abs / LAKH, 2)}L`;
  if (abs >= 1000) return `${sign}₹${trim(abs / 1000, 1)}k`;
  return formatINR(amount);
}

/** Percentage for display: 0.1834 → "18%" (or with decimals). */
export function formatPct(fraction: number, decimals = 0): string {
  return `${(fraction * 100).toFixed(decimals)}%`;
}

/** Round to paise to keep sums stable. */
export function round2(n: number): number {
  return Math.round(n * 100) / 100;
}
