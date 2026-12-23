"use client";

import Link from "next/link";
import { useMemo } from "react";
import { usePhdOffers } from "@/hooks/usePhd";
import { useNow } from "@/hooks/useVenues";
import { offerStatus } from "@/lib/phd/schedule";
import { PHD_TEXT } from "@/lib/phd/i18n";
import { formatDeadline } from "@/lib/venues/format";
import { VENUE_TEXT, useVenueLang } from "@/lib/venues/i18n";
import { Card, Spinner } from "@/components/ui/primitives";
import { IconCap } from "@/components/ui/icons";
import { Countdown } from "@/components/venues/VenueParts";

/** Dashboard widget: the next open deadlines across tracked PhD positions. */
export function PhdUpcoming() {
  const state = usePhdOffers();
  const now = useNow(60_000);
  const [lang] = useVenueLang();
  const t = PHD_TEXT[lang];
  const minute = Math.floor(now.getTime() / 60_000);
  const items = useMemo(() => {
    if (state.status !== "ready") return [];
    const at = new Date(minute * 60_000);
    return state.offers
      .flatMap((o) => offerStatus(o, at).upcoming.map((u) => ({ offer: o, ...u })))
      .sort((a, b) => a.at.localeCompare(b.at))
      .slice(0, 4);
  }, [state, minute]);
  const overdue = useMemo(
    () => (state.status === "ready" ? state.offers.reduce((n, o) => n + offerStatus(o, new Date(minute * 60_000)).overdue.length, 0) : 0),
    [state, minute],
  );

  return (
    <Card>
      <div className="mb-4 flex items-center justify-between">
        <h2 className="flex items-center gap-2 font-semibold">
          <span className="text-brand-600 dark:text-brand-300"><IconCap size={18} /></span>
          {t.dashboardTitle}
        </h2>
        <Link href="/phd" className="text-sm font-medium text-brand-700 hover:underline dark:text-brand-300">{t.dashboardAll}</Link>
      </div>
      {state.status === "loading" && <Spinner label="…" />}
      {state.status === "error" && <p className="text-sm text-stone-500">{state.message}</p>}
      {state.status === "ready" && items.length === 0 && <p className="text-sm text-stone-500">{t.dashboardEmpty}</p>}
      {overdue > 0 && <p className="mb-2 text-sm font-medium text-red-700 dark:text-red-300">⚠ {t.overdue(overdue)}</p>}
      <ul className="divide-y divide-stone-100 dark:divide-stone-800">
        {items.map((x) => (
          <li key={`${x.offer.id}-${x.deadline.id}`} className="flex flex-wrap items-center justify-between gap-3 py-3">
            <div className="min-w-0">
              <p className="truncate font-medium text-stone-900 dark:text-white">{x.offer.university}{x.offer.program ? ` · ${x.offer.program}` : ""}</p>
              <p className="text-xs text-stone-500">{x.deadline.label || t.kind[x.deadline.kind]} · {formatDeadline(x.at, "local", t.locale)}</p>
            </div>
            <Countdown at={x.at} t={VENUE_TEXT[lang]} />
          </li>
        ))}
      </ul>
    </Card>
  );
}
