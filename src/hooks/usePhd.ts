"use client";

import { useCallback, useEffect, useState } from "react";
import type { PhdOffer } from "@/lib/phd/types";
import { PHD_CHANGED_EVENT, listOffers } from "@/lib/storage/phd";

export type PhdState = { status: "loading" } | { status: "error"; message: string } | { status: "ready"; offers: PhdOffer[] };

/** PhD offers from IndexedDB, reloaded whenever any tab of this page changes them. */
export function usePhdOffers(): PhdState {
  const [state, setState] = useState<PhdState>({ status: "loading" });
  const load = useCallback(() => {
    listOffers()
      .then((offers) => setState({ status: "ready", offers }))
      .catch((e: unknown) => setState({ status: "error", message: e instanceof Error ? e.message : "Could not read local data." }));
  }, []);
  useEffect(() => {
    load();
    window.addEventListener(PHD_CHANGED_EVENT, load);
    return () => window.removeEventListener(PHD_CHANGED_EVENT, load);
  }, [load]);
  return state;
}
