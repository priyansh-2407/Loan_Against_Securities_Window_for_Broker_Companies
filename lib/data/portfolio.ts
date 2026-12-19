/**
 * Seeded demo portfolio (CLAUDE.md F2): about ₹5L, in the research sample's ₹2L–₹10L band.
 * Prices are demo snapshots; the crash replay (F8) uses real cached history.
 * Users can edit quantities on the eligibility screen.
 */
import type { Holding } from "@/lib/engine";

export interface DemoHolding extends Holding {
  /** Short label for chips and lists. */
  short: string;
  /** Where real prices come from (used by the price cache in F8). */
  source: { schemeCode?: number; ticker?: string };
}

export const DEMO_PORTFOLIO: DemoHolding[] = [
  {
    id: "nifty",
    name: "UTI Nifty 50 Index Fund",
    nameHi: "UTI निफ्टी 50 इंडेक्स फंड",
    short: "Nifty 50 Index",
    kind: "equity_mf",
    isIndexFund: true,
    units: 1200,
    price: 171.42,
    avgCost: 142.1,
    buyDate: "2024-08-12",
    source: { schemeCode: 120716 },
  },
  {
    id: "flexi",
    name: "Parag Parikh Flexi Cap Fund",
    nameHi: "पराग पारिख फ्लेक्सी कैप फंड",
    short: "Flexi Cap",
    kind: "equity_mf",
    units: 1500,
    price: 89.6,
    avgCost: 81.3,
    buyDate: "2026-05-04",
    source: { schemeCode: 122639 },
  },
  {
    id: "liquid",
    name: "HDFC Liquid Fund",
    nameHi: "HDFC लिक्विड फंड",
    short: "Liquid Fund",
    kind: "liquid_mf",
    units: 10,
    price: 5214.8,
    avgCost: 4980.2,
    buyDate: "2026-02-20",
    source: { schemeCode: 119091 },
  },
  {
    id: "reliance",
    name: "Reliance Industries",
    nameHi: "रिलायंस इंडस्ट्रीज",
    short: "RELIANCE",
    kind: "share",
    units: 40,
    price: 1498.5,
    avgCost: 1312,
    buyDate: "2025-03-18",
    source: { ticker: "RELIANCE.NS" },
  },
  {
    id: "embassy",
    name: "Embassy Office Parks REIT",
    nameHi: "एम्बेसी ऑफिस पार्क्स REIT",
    short: "Embassy REIT",
    kind: "reit",
    units: 150,
    price: 402.3,
    avgCost: 371.5,
    buyDate: "2025-09-09",
    payoutPerUnit: 6, // ₹ per quarter: demo assumption, not a forecast
    source: { ticker: "EMBASSY.NS" },
  },
  {
    id: "niftyfut",
    name: "NIFTY Jan futures",
    nameHi: "निफ्टी जनवरी फ्यूचर्स",
    short: "NIFTY FUT",
    kind: "fno",
    units: 75,
    // Demo assumption: the MARGIN DEPOSIT per unit (₹3,000 × 75 = ₹2,25,000), which is the investor's
    // own money. Not the contract value, which is several times larger and isn't owned.
    price: 3000,
    avgCost: 3000,
    buyDate: "2026-12-01",
    source: {},
  },
];

/** Masked demo bank account. Not a real account. */
export const DEMO_BANK = { name: "Demo Bank", masked: "XXXX 4821" };
