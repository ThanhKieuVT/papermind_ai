"use client";

import { useCallback, useEffect, useState } from "react";
import { snapshotSchema, type Overrides, type RatesSnapshot } from "@/lib/fx/rates";

const CACHE_KEY = "papermind:fx-rates";
const OVERRIDES_KEY = "papermind:fx-overrides";
const FX_EVENT = "papermind:fx-changed";

export type FxState = { rates: RatesSnapshot | null; loading: boolean; error: string | null; fromCache: boolean };

function readCache(): RatesSnapshot | null {
  try {
    const parsed = snapshotSchema.safeParse(JSON.parse(localStorage.getItem(CACHE_KEY) ?? "null"));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

/** Reference rates from /api/fx; falls back to the last rates saved in this browser when offline. */
export function useFxRates(): FxState {
  const [state, setState] = useState<FxState>({ rates: null, loading: true, error: null, fromCache: false });
  useEffect(() => {
    const cached = readCache();
    if (cached) setState({ rates: cached, loading: true, error: null, fromCache: true });
    let cancelled = false;
    fetch("/api/fx")
      .then(async (r) => {
        const body: unknown = await r.json();
        if (!r.ok) throw new Error((body as { error?: { message?: string } })?.error?.message ?? "Exchange rates unavailable.");
        return snapshotSchema.parse(body);
      })
      .then((rates) => {
        if (cancelled) return;
        try {
          localStorage.setItem(CACHE_KEY, JSON.stringify(rates));
        } catch {
          // ignore
        }
        setState({ rates, loading: false, error: null, fromCache: false });
      })
      .catch((e: unknown) => {
        if (!cancelled) setState({ rates: cached, loading: false, error: e instanceof Error ? e.message : String(e), fromCache: cached !== null });
      });
    return () => {
      cancelled = true;
    };
  }, []);
  return state;
}

function readOverrides(): Overrides {
  try {
    const raw = JSON.parse(localStorage.getItem(OVERRIDES_KEY) ?? "{}") as unknown;
    if (!raw || typeof raw !== "object") return {};
    return Object.fromEntries(Object.entries(raw).filter(([k, v]) => /^[A-Z]{3}$/.test(k) && typeof v === "number" && v > 0)) as Overrides;
  } catch {
    return {};
  }
}

/** The user's own VND rates per currency (e.g. their bank's), kept in this browser. */
export function useFxOverrides(): [Overrides, (currency: string, rate: number | null) => void] {
  const [overrides, setOverrides] = useState<Overrides>({});
  useEffect(() => {
    const load = () => setOverrides(readOverrides());
    load();
    window.addEventListener(FX_EVENT, load);
    return () => window.removeEventListener(FX_EVENT, load);
  }, []);
  const update = useCallback((currency: string, rate: number | null) => {
    const next = { ...readOverrides() };
    if (rate && rate > 0) next[currency] = rate;
    else delete next[currency];
    try {
      localStorage.setItem(OVERRIDES_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
    window.dispatchEvent(new Event(FX_EVENT));
  }, []);
  return [overrides, update];
}
