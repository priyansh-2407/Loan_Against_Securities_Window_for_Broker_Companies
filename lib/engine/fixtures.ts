/** Test fixtures: small, round-numbered holdings so every expected value can be checked by hand. */
import type { AssetKind, Holding } from "./types";

export function mk(
  id: string,
  kind: AssetKind,
  units: number,
  price: number,
  extra: Partial<Holding> = {},
): Holding {
  return { id, name: id, kind, units, price, avgCost: price, buyDate: "2025-01-01", ...extra };
}
