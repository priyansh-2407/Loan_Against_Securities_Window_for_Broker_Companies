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
function trim(n: number, max: number, round: Round): string {
  if (round === "nearest") return String(Number(n.toFixed(max)));
  const f = 10 ** max;
  return String((round === "down" ? Math.floor(n * f + 1e-6) : Math.ceil(n * f - 1e-6)) / f);
}

type Round = "nearest" | "down" | "up";

/** Short form: 50000 → "₹50k", 250000 → "₹2.5L", 12000000 → "₹1.2Cr". Below ₹1,000 shows the full amount. */
export function formatINRShort(amount: number, round: Round = "nearest"): string {
  const sign = amount < 0 ? "−" : "";
  const abs = Math.abs(amount);
  if (abs >= CRORE) return `${sign}₹${trim(abs / CRORE, 2, round)}Cr`;
  if (abs >= LAKH) return `${sign}₹${trim(abs / LAKH, 2, round)}L`;
  if (abs >= 1000) return `${sign}₹${trim(abs / 1000, 1, round)}k`;
  return formatINR(amount);
}

/**
 * One rounding rule everywhere: limits (and what's available or safe to take) round DOWN, shortfalls
 * and repayments that must cover something round UP. So we never show a rupee more than you can
 * borrow, or a rupee less than you need. The tiny allowance absorbs floating-point dust.
 * Example: limit ₹1,23,956.78 → ₹1,23,956 or ₹1.23L. Shortfall ₹43,543.20 → ₹43,544 or ₹43.6k.
 */
export const roundLimit = (n: number): number => Math.floor(n + 1e-6);
export const formatLimit = (n: number): string => formatINR(roundLimit(n));
export const formatLimitShort = (n: number): string => formatINRShort(roundLimit(n), "down");
export const roundShort = (n: number): number => Math.ceil(n - 1e-6);
export const formatShortfall = (n: number): string => formatINR(roundShort(n));
export const formatShortfallShort = (n: number): string => formatINRShort(roundShort(n), "up");

/** Percentage for display: 0.1834 → "18%" (or with decimals). */
export function formatPct(fraction: number, decimals = 0): string {
  return `${(fraction * 100).toFixed(decimals)}%`;
}

/** Round to paise to keep sums stable. */
export function round2(n: number): number {
  return Math.round(n * 100) / 100;
}
