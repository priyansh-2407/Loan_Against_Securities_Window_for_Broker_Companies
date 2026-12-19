/**
 * break-ui fixtures (dev only). Realistic worst cases for the portfolio, swapped in at
 * the same boundary as the demo data (store.holdings). Kept as a regression fixture.
 */
import type { DemoHolding } from "./portfolio";
import { DEMO_PORTFOLIO } from "./portfolio";

export type DataMode = "demo" | "worst" | "one" | "empty";

const base = { avgCost: 1, buyDate: "2025-06-01", source: {} } as const;

export const WORST_PORTFOLIO: DemoHolding[] = [
  {
    ...base,
    id: "w1",
    // Real AMFI-style scheme name: long, with plan and option suffixes.
    name: "Aditya Birla Sun Life Nifty Smallcap 50 Index Fund - Direct Plan - Growth",
    nameHi: "आदित्य बिड़ला सन लाइफ निफ्टी स्मॉलकैप 50 इंडेक्स फंड - डायरेक्ट प्लान - ग्रोथ",
    short: "ABSL Smallcap",
    kind: "equity_mf",
    isIndexFund: true,
    units: 123456.789, // fractional MF units, 6 digits
    price: 18.4321,
  },
  {
    ...base,
    id: "w2",
    name: "L&T", // very short, ampersand
    nameHi: "एल एंड टी",
    short: "L&T",
    kind: "share",
    units: 1, // pluralisation: "1 unit"
    price: 3612.85,
  },
  {
    ...base,
    id: "w3",
    name: "MRF", // highest-priced Indian share: 75 shares ≈ ₹1Cr
    nameHi: "एमआरएफ",
    short: "MRF",
    kind: "share",
    units: 75,
    price: 138450,
  },
  {
    ...base,
    id: "w4",
    name: "Mindspace Business Parks REIT",
    nameHi: "माइंडस्पेस बिज़नेस पार्क्स REIT",
    short: "Mindspace",
    kind: "reit",
    units: 0, // everything sold: zero units, ₹0
    price: 389.1,
    payoutPerUnit: 5.5,
  },
  {
    ...base,
    id: "w4b",
    name: "National Highways Infra Trust (InvIT) Units Series II",
    nameHi: "नेशनल हाईवेज़ इन्फ्रा ट्रस्ट (InvIT) यूनिट्स सीरीज़ II",
    short: "NHIT",
    kind: "invit", // payout bigger than a quarter's interest on a small loan
    units: 125000,
    price: 131.6,
    payoutPerUnit: 2.85,
  },
  {
    ...base,
    id: "w5",
    name: "Nippon India ETF Gold BeES",
    nameHi: "निप्पॉन इंडिया ETF गोल्ड BeES",
    short: "GOLDBEES",
    kind: "commodity_etf", // has value but not eligible
    units: 2400,
    price: 64.27,
  },
  {
    ...base,
    id: "w6",
    name: "BANKNIFTY 30 Dec 2026 52000 CE",
    nameHi: "बैंकनिफ्टी 30 दिसं 2026 52000 CE",
    short: "BANKNIFTY CE",
    kind: "fno",
    units: 30,
    price: 0,
  },
];

export function holdingsFor(mode: DataMode): DemoHolding[] {
  switch (mode) {
    case "worst":
      return WORST_PORTFOLIO.map((h) => ({ ...h }));
    case "one":
      return [{ ...DEMO_PORTFOLIO[0], units: 1 }];
    case "empty":
      return [];
    default:
      return DEMO_PORTFOLIO.map((h) => ({ ...h }));
  }
}
