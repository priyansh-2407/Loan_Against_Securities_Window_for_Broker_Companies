/**
 * Downloads the real prices used by the crash replay and saves only the crash window, so the demo
 * works offline. Run: npm run prices
 *
 * Sources: mutual fund NAVs from mfapi.in (AMFI data); shares and REITs from Yahoo Finance.
 * Yahoo closes are adjusted for later splits and bonuses, which is fine here: the replay only uses
 * day-to-day changes, and a constant adjustment doesn't alter those.
 */
import { mkdir, writeFile } from "node:fs/promises";

const FROM = "2019-12-31"; // one day early, so 1 Jan always has a price to carry forward
const TO = "2020-04-30";

const FUNDS = [
  { id: "nifty", code: 120716, expect: "UTI Nifty 50 Index Fund - Direct Plan - Growth" },
  { id: "flexi", code: 122639, expect: "Parag Parikh Flexi Cap Fund - Direct Plan - Growth" },
  { id: "liquid", code: 119091, expect: "HDFC Liquid Fund - Direct Plan - Growth Option" },
];
const TICKERS = [
  { id: "reliance", ticker: "RELIANCE.NS" },
  { id: "embassy", ticker: "EMBASSY.NS" },
];

const get = async (url) => {
  const res = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0" }, signal: AbortSignal.timeout(40_000) });
  if (!res.ok) throw new Error(`${res.status} from ${url}`);
  return res.json();
};
const inWindow = ([date]) => date >= FROM && date <= TO;

const series = {};
for (const { id, code, expect } of FUNDS) {
  const { meta, data } = await get(`https://api.mfapi.in/mf/${code}`);
  if (meta.scheme_name !== expect) throw new Error(`Scheme ${code} is "${meta.scheme_name}", expected "${expect}"`);
  series[id] = {
    source: `mfapi.in/mf/${code}`,
    name: meta.scheme_name,
    prices: data.map((r) => [r.date.split("-").reverse().join("-"), Number(r.nav)]).filter(inWindow).sort(),
  };
}
for (const { id, ticker } of TICKERS) {
  const sec = (d) => Date.parse(`${d}T00:00:00Z`) / 1000;
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${ticker}?period1=${sec(FROM)}&period2=${sec(TO) + 86400}&interval=1d`;
  const r = (await get(url)).chart.result[0];
  const close = r.indicators.quote[0].close;
  series[id] = {
    source: `Yahoo Finance ${ticker}`,
    name: r.meta.longName,
    prices: r.timestamp
      .map((t, i) => [new Date((t + r.meta.gmtoffset) * 1000).toISOString().slice(0, 10), close[i] && Math.round(close[i] * 100) / 100])
      .filter((p) => p[1] && inWindow(p)),
  };
}
for (const [id, s] of Object.entries(series)) {
  if (s.prices.length < 70) throw new Error(`${id}: only ${s.prices.length} prices`);
  if (s.prices.some(([, p]) => !(p > 0))) throw new Error(`${id}: bad price`);
}

await mkdir("data/cache", { recursive: true });
const rows = Object.entries(series).map(
  ([id, s]) => `    ${JSON.stringify(id)}: {"source": ${JSON.stringify(s.source)}, "name": ${JSON.stringify(s.name)}, "prices": ${JSON.stringify(s.prices)}}`,
);
await writeFile("data/cache/crash-2020.json", `{\n  "from": "${FROM}",\n  "to": "${TO}",\n  "series": {\n${rows.join(",\n")}\n  }\n}\n`);
for (const [id, s] of Object.entries(series)) console.log(id, s.prices.length, s.prices[0], s.prices.at(-1));
