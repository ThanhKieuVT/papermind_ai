"use client";

import { useEffect, useState } from "react";
import type { FxState } from "@/hooks/useFx";
import { formatRate, formatVnd, marketRateToVnd, toVnd, type Overrides } from "@/lib/fx/rates";
import { monthlyStipend } from "@/lib/phd/schedule";
import type { PhdText } from "@/lib/phd/i18n";
import type { PhdOffer } from "@/lib/phd/types";
import { Card, inputClass } from "@/components/ui/primitives";

export interface Fx {
  state: FxState;
  overrides: Overrides;
}

/** "≈ 72,2 triệu ₫/tháng" for an offer's allowance, or nothing when it cannot be converted. */
export function VndLine({ info, years, fx, t, className }: { info: PhdOffer["stipendInfo"]; years: number | null; fx: Fx; t: PhdText; className?: string }) {
  const monthly = monthlyStipend(info);
  if (!monthly || info.currency.trim().toUpperCase() === "VND") return null;
  const lo = toVnd(monthly.min, info.currency, fx.state.rates, fx.overrides);
  if (!lo) return null;
  const hi = monthly.max !== null ? toVnd(monthly.max, info.currency, fx.state.rates, fx.overrides) : null;
  const range = formatVnd(lo.vnd, t.locale) + (hi ? ` – ${formatVnd(hi.vnd, t.locale)}` : "");
  const total = years ? formatVnd(lo.vnd * 12 * years, t.locale) + (hi ? ` – ${formatVnd(hi.vnd * 12 * years, t.locale)}` : "") : null;
  return (
    <p className={className}>
      <span className="font-semibold text-[#5c6748] dark:text-[#b0b99a]">{t.money.vnd(range)}</span>
      {total && years ? <span className="text-stone-500"> · {t.money.vndTotal(total, years)}</span> : null}
      <span className="text-xs text-stone-400"> (1 {info.currency.toUpperCase()} = {formatRate(lo.rate, t.locale)} ₫{lo.kind === "manual" ? `, ${t.money.fxUsingMine}` : ""})</span>
    </p>
  );
}

function RateInput({ value, onCommit, label }: { value: number | undefined; onCommit: (v: number | null) => void; label: string }) {
  const [text, setText] = useState(value ? String(value) : "");
  useEffect(() => setText(value ? String(value) : ""), [value]);
  return (
    <input
      aria-label={label}
      inputMode="decimal"
      className={`${inputClass} !w-32 !py-1.5`}
      placeholder="—"
      value={text}
      onChange={(e) => setText(e.target.value)}
      onBlur={() => {
        const n = Number(text.replace(/[\s.,](?=\d{3}\b)/g, "").replace(",", "."));
        onCommit(text.trim() && Number.isFinite(n) && n > 0 ? n : null);
      }}
    />
  );
}

/** Rates for every foreign currency used by the tracked offers, with the user's own override. */
export function FxPanel({ offers, fx, onOverride, t }: { offers: PhdOffer[]; fx: Fx; onOverride: (currency: string, rate: number | null) => void; t: PhdText }) {
  const currencies = [...new Set(offers.map((o) => o.stipendInfo.currency.trim().toUpperCase()).filter((c) => /^[A-Z]{3}$/.test(c) && c !== "VND"))].sort();
  const m = t.money;
  const date = fx.state.rates ? new Date(fx.state.rates.updatedAt).toLocaleDateString(t.locale) : "";
  return (
    <Card className="mb-6 !p-4 sm:!p-5">
      <h2 className="font-semibold">{m.fxTitle}</h2>
      <p className="mt-1 text-sm text-stone-500">{m.fxHint}</p>
      {currencies.length === 0 ? (
        <p className="mt-3 text-sm text-stone-400">{m.fxNone}</p>
      ) : (
        <table className="mt-3 text-sm">
          <thead>
            <tr className="text-left text-xs text-stone-400">
              <th className="pr-6 font-medium" />
              <th className="pr-6 font-medium">{m.fxMarket}</th>
              <th className="font-medium">{m.fxMine}</th>
            </tr>
          </thead>
          <tbody>
            {currencies.map((c) => {
              const market = marketRateToVnd(c, fx.state.rates);
              return (
                <tr key={c}>
                  <td className="py-1 pr-6 font-semibold">1 {c}</td>
                  <td className="py-1 pr-6 tabular-nums">{market ? `${formatRate(market, t.locale)} ₫` : "—"}</td>
                  <td className="py-1"><RateInput value={fx.overrides[c]} onCommit={(v) => onOverride(c, v)} label={`${m.fxMine} ${c}`} /></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
      <p className="mt-3 text-xs text-stone-400">
        {fx.state.rates && !fx.state.error && (
          <>
            {m.fxSource(date)}{" "}
            <a className="underline" href={fx.state.rates.sourceUrl} target="_blank" rel="noopener noreferrer">exchangerate-api.com</a>
          </>
        )}
        {fx.state.error && (fx.state.fromCache ? m.fxCached(date) : m.fxUnavailable)}
      </p>
    </Card>
  );
}
