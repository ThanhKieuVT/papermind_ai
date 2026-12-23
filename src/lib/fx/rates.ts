import { z } from "zod";

/** Reference exchange rates, relative to `base` (1 base = rates[X] units of X). */
export interface RatesSnapshot {
  base: string;
  rates: Record<string, number>;
  /** When the provider last updated the rates (ISO). */
  updatedAt: string;
  source: string;
  sourceUrl: string;
}

export const FX_SOURCE = "ExchangeRate-API";
export const FX_SOURCE_URL = "https://www.exchangerate-api.com";
export const FX_UPSTREAM = "https://open.er-api.com/v6/latest/USD";

const upstreamSchema = z.object({
  result: z.literal("success"),
  base_code: z.string().regex(/^[A-Z]{3}$/),
  time_last_update_unix: z.number().int().positive(),
  rates: z.record(z.string().regex(/^[A-Z]{3}$/), z.number().positive().finite()),
});

/** Validates the provider's response; throws if it is not usable (e.g. missing VND). */
export function parseUpstream(json: unknown): RatesSnapshot {
  const d = upstreamSchema.parse(json);
  if (!d.rates.VND || !d.rates[d.base_code]) throw new Error("Exchange-rate response is missing required currencies.");
  return {
    base: d.base_code,
    rates: d.rates,
    updatedAt: new Date(d.time_last_update_unix * 1000).toISOString(),
    source: FX_SOURCE,
    sourceUrl: FX_SOURCE_URL,
  };
}

export const snapshotSchema = z.object({
  base: z.string(),
  rates: z.record(z.string(), z.number().positive().finite()),
  updatedAt: z.string(),
  source: z.string(),
  sourceUrl: z.string(),
});

/** VND for one unit of `currency` from the snapshot, or null when unknown. */
export function marketRateToVnd(currency: string, snap: RatesSnapshot | null): number | null {
  const code = currency.trim().toUpperCase();
  if (!snap || !/^[A-Z]{3}$/.test(code)) return null;
  if (code === "VND") return 1;
  const vnd = snap.rates.VND;
  const cur = snap.rates[code];
  return vnd && cur ? vnd / cur : null;
}

export type Overrides = Record<string, number>;

export interface VndConversion {
  vnd: number;
  /** VND per 1 unit of the source currency. */
  rate: number;
  kind: "manual" | "market" | "same";
}

/** Converts using the user's own rate when set, otherwise the reference rate. */
export function toVnd(amount: number, currency: string, snap: RatesSnapshot | null, overrides: Overrides = {}): VndConversion | null {
  const code = currency.trim().toUpperCase();
  if (code === "VND") return { vnd: amount, rate: 1, kind: "same" };
  const manual = overrides[code];
  if (manual && manual > 0) return { vnd: amount * manual, rate: manual, kind: "manual" };
  const rate = marketRateToVnd(code, snap);
  return rate ? { vnd: amount * rate, rate, kind: "market" } : null;
}

/** "72,2 triệu ₫" / "72.2 million ₫" style for amounts ≥ 1 million, otherwise the full amount. */
export function formatVnd(vnd: number, locale: string): string {
  const vi = locale.startsWith("vi");
  if (vnd >= 1e9) return `${new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(vnd / 1e9)} ${vi ? "tỷ" : "billion"} ₫`;
  if (vnd >= 1e6) return `${new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(vnd / 1e6)} ${vi ? "triệu" : "million"} ₫`;
  return `${new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(Math.round(vnd / 1000) * 1000)} ₫`;
}

export function formatRate(rate: number, locale: string): string {
  return new Intl.NumberFormat(locale, { maximumFractionDigits: rate < 100 ? 2 : 0 }).format(rate);
}
