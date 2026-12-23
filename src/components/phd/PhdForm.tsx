"use client";

import { useState, type FormEvent } from "react";
import { BASES, COVERS, DEADLINE_KINDS, FUNDING, PERIODS, PHD_STATUSES, REQ_STATUSES, type DeadlineKind, type PhdDeadline, type PhdOffer, type ReqStatus, type Stipend } from "@/lib/phd/types";
import { DEADLINE_ZONES, deadlineAt, formatMoney, monthlyStipend } from "@/lib/phd/schedule";
import { extractDeadlineCandidates, extractFunding, type DateCandidate, type FundingCandidates } from "@/lib/phd/extract";
import { ZONE_LABELS, type PhdText } from "@/lib/phd/i18n";
import { formatDeadline } from "@/lib/venues/format";
import { Alert, Button, cx, inputClass, labelClass } from "@/components/ui/primitives";
import { VndLine, type Fx } from "@/components/phd/Fx";

const newId = () => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`);

export function emptyOffer(t: PhdText, now = new Date()): PhdOffer {
  return {
    id: newId(),
    university: "",
    program: "",
    supervisor: "",
    country: "",
    url: null,
    funding: "unknown",
    stipend: "",
    stipendInfo: { amount: null, amountMax: null, currency: "EUR", period: "month", basis: "unknown" },
    covers: [],
    durationYears: null,
    requirements: [],
    status: "interested",
    deadlines: [],
    checklist: t.defaultChecklist.map((label) => ({ id: newId(), label, done: false })),
    notes: "",
    createdAt: now.toISOString(),
    updatedAt: now.toISOString(),
  };
}

const DEFAULT_ZONE = "Asia/Ho_Chi_Minh";
const CURRENCIES = ["EUR", "USD", "GBP", "CHF", "SEK", "DKK", "NOK", "SGD", "AUD", "CAD", "NZD", "HKD", "JPY", "KRW", "CNY", "VND"];
const num = (v: string): number | null => {
  const n = Number(v.replace(/[\s,]/g, ""));
  return v.trim() && Number.isFinite(n) && n >= 0 ? n : null;
};
const zoneLabel = (z: string) => ZONE_LABELS[z] ?? z.replace(/_/g, " ");

export function PhdForm({ initial, t, fx, onSave, onCancel, initialPaste = "" }: { initial: PhdOffer; t: PhdText; fx: Fx; onSave: (offer: PhdOffer) => Promise<void>; onCancel: () => void; initialPaste?: string }) {
  const f = t.form;
  const m = t.money;
  const r = t.req;
  const [draft, setDraft] = useState<PhdOffer>(initial);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [paste, setPaste] = useState(initialPaste);
  const [candidates, setCandidates] = useState<DateCandidate[] | null>(() => (initialPaste ? extractDeadlineCandidates(initialPaste) : null));
  const [funding, setFunding] = useState<FundingCandidates | null>(() => (initialPaste ? extractFunding(initialPaste) : null));
  const [newReq, setNewReq] = useState("");
  const [newItem, setNewItem] = useState("");

  const set = (patch: Partial<PhdOffer>) => setDraft((d) => ({ ...d, ...patch }));
  const setMoney = (patch: Partial<Stipend>) => setDraft((d) => ({ ...d, stipendInfo: { ...d.stipendInfo, ...patch } }));
  const addReq = (label: string) =>
    setDraft((d) => (d.requirements.some((r) => r.label.toLowerCase() === label.toLowerCase()) ? d : { ...d, requirements: [...d.requirements, { id: newId(), label, status: "unknown" }] }));
  const monthly = monthlyStipend(draft.stipendInfo);
  /** Applies every suggestion at once: all dates, the first amount, coverage, duration and conditions. */
  const addAll = () =>
    setDraft((d) => {
      const deadlines = [...d.deadlines];
      for (const c of candidates ?? []) {
        if (!deadlines.some((x) => x.date === c.date && x.kind === c.kind)) {
          deadlines.push({ id: newId(), kind: c.kind, label: "", date: c.date, time: c.time, timezone: c.timezone ?? DEFAULT_ZONE, done: false });
        }
      }
      const requirements = [...d.requirements];
      for (const r of funding?.requirements ?? []) {
        if (!requirements.some((x) => x.label.toLowerCase() === r.label.toLowerCase())) requirements.push({ id: newId(), label: r.label, status: "unknown" });
      }
      const s0 = funding?.stipends[0];
      return {
        ...d,
        deadlines,
        requirements,
        covers: [...new Set([...d.covers, ...(funding?.covers ?? [])])],
        durationYears: d.durationYears ?? funding?.durationYears ?? null,
        stipendInfo: d.stipendInfo.amount === null && s0 ? { amount: s0.amount, amountMax: s0.amountMax, currency: s0.currency, period: s0.period, basis: s0.basis } : d.stipendInfo,
        funding: d.funding === "unknown" && /fully[- ]funded|toàn phần/i.test(paste) ? "full" : d.funding,
        url: d.url ?? (/https?:\/\/\S+/.exec(paste)?.[0].replace(/[).,;]+$/, "") ?? null),
      };
    });
  const setDeadline = (id: string, patch: Partial<PhdDeadline>) =>
    set({ deadlines: draft.deadlines.map((d) => (d.id === id ? { ...d, ...patch } : d)) });
  const addDeadline = (d: Partial<PhdDeadline> = {}) =>
    set({ deadlines: [...draft.deadlines, { id: newId(), kind: "application", label: "", date: "", time: null, timezone: DEFAULT_ZONE, done: false, ...d }] });
  const zones = (current: string) => (DEADLINE_ZONES as readonly string[]).includes(current) ? DEADLINE_ZONES : [current, ...DEADLINE_ZONES];
  const isAdded = (c: DateCandidate) => draft.deadlines.some((d) => d.date === c.date && d.kind === c.kind);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const bad = draft.deadlines.find((d) => !deadlineAt(d));
    if (bad) {
      setError(`${t.kind[bad.kind]}: ${f.date}?`);
      return;
    }
    setSaving(true);
    try {
      await onSave({ ...draft, url: draft.url?.trim() ? draft.url.trim() : null });
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label htmlFor="phd-uni" className={labelClass}>{f.university} *</label>
          <input id="phd-uni" required maxLength={300} className={inputClass} value={draft.university} onChange={(e) => set({ university: e.target.value })} />
        </div>
        <div>
          <label htmlFor="phd-program" className={labelClass}>{f.program}</label>
          <input id="phd-program" maxLength={300} className={inputClass} value={draft.program} onChange={(e) => set({ program: e.target.value })} />
        </div>
        <div>
          <label htmlFor="phd-sup" className={labelClass}>{f.supervisor}</label>
          <input id="phd-sup" maxLength={300} className={inputClass} value={draft.supervisor} onChange={(e) => set({ supervisor: e.target.value })} />
        </div>
        <div>
          <label htmlFor="phd-country" className={labelClass}>{f.country}</label>
          <input id="phd-country" maxLength={100} className={inputClass} value={draft.country} onChange={(e) => set({ country: e.target.value })} />
        </div>
        <div>
          <label htmlFor="phd-status" className={labelClass}>{f.status}</label>
          <select id="phd-status" className={inputClass} value={draft.status} onChange={(e) => set({ status: e.target.value as PhdOffer["status"] })}>
            {PHD_STATUSES.map((s) => <option key={s} value={s}>{t.status[s]}</option>)}
          </select>
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="phd-url" className={labelClass}>{f.url}</label>
          <input id="phd-url" type="url" maxLength={2000} placeholder="https://" className={inputClass} value={draft.url ?? ""} onChange={(e) => set({ url: e.target.value })} />
        </div>
      </div>

      <fieldset className="rounded-xl p-4 ring-1 ring-inset ring-stone-200 dark:ring-stone-700">
        <legend className="px-1 text-sm font-semibold">{m.section}</legend>
        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <label htmlFor="phd-funding" className={labelClass}>{f.funding}</label>
            <select id="phd-funding" className={inputClass} value={draft.funding} onChange={(e) => set({ funding: e.target.value as PhdOffer["funding"] })}>
              {FUNDING.map((x) => <option key={x} value={x}>{t.funding[x]}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="phd-amount" className={labelClass}>{m.amount}</label>
            <input id="phd-amount" inputMode="decimal" className={inputClass} value={draft.stipendInfo.amount ?? ""} onChange={(e) => setMoney({ amount: num(e.target.value) })} />
          </div>
          <div>
            <label htmlFor="phd-amount-max" className={labelClass}>{m.amountMax}</label>
            <input id="phd-amount-max" inputMode="decimal" className={inputClass} value={draft.stipendInfo.amountMax ?? ""} onChange={(e) => setMoney({ amountMax: num(e.target.value) })} />
          </div>
          <div>
            <label htmlFor="phd-currency" className={labelClass}>{m.currency}</label>
            <input id="phd-currency" list="phd-currencies" maxLength={10} className={inputClass} value={draft.stipendInfo.currency} onChange={(e) => setMoney({ currency: e.target.value.toUpperCase() })} />
            <datalist id="phd-currencies">{CURRENCIES.map((c) => <option key={c} value={c} />)}</datalist>
          </div>
          <div>
            <label htmlFor="phd-period" className={labelClass}>{m.periodLabel}</label>
            <select id="phd-period" className={inputClass} value={draft.stipendInfo.period} onChange={(e) => setMoney({ period: e.target.value as Stipend["period"] })}>
              {PERIODS.map((x) => <option key={x} value={x}>{m.period[x]}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="phd-basis" className={labelClass}>{m.basisLabel}</label>
            <select id="phd-basis" className={inputClass} value={draft.stipendInfo.basis} onChange={(e) => setMoney({ basis: e.target.value as Stipend["basis"] })}>
              {BASES.map((x) => <option key={x} value={x}>{m.basis[x]}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="phd-duration" className={labelClass}>{m.duration}</label>
            <input id="phd-duration" inputMode="decimal" className={inputClass} value={draft.durationYears ?? ""} onChange={(e) => { const n = num(e.target.value); set({ durationYears: n && n <= 10 ? n : null }); }} />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="phd-stipend" className={labelClass}>{f.stipend}</label>
            <input id="phd-stipend" maxLength={200} placeholder={f.stipendPlaceholder} className={inputClass} value={draft.stipend} onChange={(e) => set({ stipend: e.target.value })} />
          </div>
        </div>
        {monthly && draft.stipendInfo.period === "year" && (
          <p className="mt-2 text-sm text-stone-600 dark:text-stone-300">
            {m.monthlyEq(formatMoney(monthly.min, draft.stipendInfo.currency, t.locale) + (monthly.max ? `–${formatMoney(monthly.max, draft.stipendInfo.currency, t.locale)}` : ""))}
          </p>
        )}
        <VndLine info={draft.stipendInfo} years={draft.durationYears} fx={fx} t={t} className="mt-2 text-sm" />
        <p className="mb-1.5 mt-3 text-[13px] font-medium text-stone-700 dark:text-stone-300">{m.covers}</p>
        <div className="flex flex-wrap gap-x-4 gap-y-1.5">
          {COVERS.map((c) => (
            <label key={c} className="flex items-center gap-1.5 text-sm">
              <input type="checkbox" checked={draft.covers.includes(c)} onChange={(e) => set({ covers: e.target.checked ? [...draft.covers, c] : draft.covers.filter((x) => x !== c) })} />
              {m.cover[c]}
            </label>
          ))}
        </div>
        <p className="mt-2 text-xs text-stone-400">{m.noConversion}</p>
      </fieldset>

      <fieldset className="rounded-xl p-4 ring-1 ring-inset ring-stone-200 dark:ring-stone-700">
        <legend className="px-1 text-sm font-semibold">{r.section}</legend>
        <p className="mb-2 text-xs text-stone-500">{r.hint}</p>
        <ul className="space-y-1.5">
          {draft.requirements.map((q) => (
            <li key={q.id} className="flex flex-wrap items-center gap-2">
              <input aria-label={r.section} maxLength={300} className={cx(inputClass, "min-w-0 flex-1 !py-1.5")} value={q.label} onChange={(e) => set({ requirements: draft.requirements.map((x) => (x.id === q.id ? { ...x, label: e.target.value } : x)) })} />
              <select aria-label={`${q.label}: ${f.status}`} className={cx(inputClass, "!w-auto !py-1.5")} value={q.status} onChange={(e) => set({ requirements: draft.requirements.map((x) => (x.id === q.id ? { ...x, status: e.target.value as ReqStatus } : x)) })}>
                {REQ_STATUSES.map((st) => <option key={st} value={st}>{r.status[st]}</option>)}
              </select>
              <button type="button" aria-label={`${f.remove}: ${q.label}`} className="text-xs text-stone-400 hover:text-red-600" onClick={() => set({ requirements: draft.requirements.filter((x) => x.id !== q.id) })}>✕</button>
            </li>
          ))}
        </ul>
        <div className="mt-2 flex gap-2">
          <input aria-label={r.add} placeholder={r.newItem} maxLength={300} className={inputClass} value={newReq} onChange={(e) => setNewReq(e.target.value)} />
          <Button size="sm" variant="secondary" disabled={!newReq.trim()} onClick={() => { addReq(newReq.trim()); setNewReq(""); }}>{r.add}</Button>
        </div>
      </fieldset>

      <details open={initialPaste ? true : undefined} className="rounded-xl bg-stone-50 p-4 dark:bg-stone-800/50">
        <summary className="cursor-pointer text-sm font-medium">{f.paste}</summary>
        <textarea
          aria-label={f.paste}
          className={cx(inputClass, "mt-3 min-h-[120px]")}
          placeholder={f.pastePlaceholder}
          value={paste}
          maxLength={100_000}
          onChange={(e) => setPaste(e.target.value)}
        />
        <Button size="sm" variant="secondary" className="mt-2" disabled={!paste.trim()} onClick={() => { setCandidates(extractDeadlineCandidates(paste)); setFunding(extractFunding(paste)); }}>
          {f.find}
        </Button>
        {candidates && funding && candidates.length + funding.stipends.length + funding.requirements.length + funding.covers.length === 0 && (
          <p className="mt-2 text-sm text-stone-500">{f.noDates}</p>
        )}
        {((candidates?.length ?? 0) + (funding ? funding.stipends.length + funding.requirements.length + funding.covers.length + (funding.durationYears ? 1 : 0) : 0)) > 1 && (
          <Button size="sm" className="mt-3" onClick={addAll}>✓ {f.addAll}</Button>
        )}
        {funding && <FundingSuggestions found={funding} t={t} draft={draft} onUseStipend={(c) => setDraft((d) => ({ ...d, stipendInfo: { amount: c.amount, amountMax: c.amountMax, currency: c.currency, period: c.period, basis: c.basis } }))} onAddReq={addReq} onCovers={(c) => set({ covers: [...new Set([...draft.covers, ...c])] })} onDuration={(n) => set({ durationYears: n })} />}
        {candidates && candidates.length > 0 && (
          <div className="mt-3">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-stone-400">{f.suggestions}</p>
            <ul className="space-y-2">
              {candidates.map((c, i) => {
                const added = isAdded(c);
                return (
                  <li key={`${c.date}-${c.kind}-${i}`}>
                    <button
                      type="button"
                      disabled={added}
                      onClick={() => addDeadline({ kind: c.kind, date: c.date, time: c.time, timezone: c.timezone ?? DEFAULT_ZONE })}
                      className="w-full rounded-lg bg-white p-3 text-left text-sm ring-1 ring-inset ring-stone-200 transition hover:ring-brand-400 disabled:opacity-60 dark:bg-stone-900 dark:ring-stone-700"
                    >
                      <span className="font-semibold">{c.date}{c.time ? ` ${c.time}` : ""}{c.timezone ? ` (${zoneLabel(c.timezone)})` : ""}</span>
                      {" · "}{t.kind[c.kind]}{added ? ` · ✓ ${f.added}` : ""}
                      {c.ambiguous && <span className="ml-2 text-xs text-[#a3542e]">⚠ {f.ambiguous}</span>}
                      <span className="mt-1 block text-xs text-stone-500">{c.snippet}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </details>

      <fieldset>
        <legend className="mb-2 text-sm font-semibold">{f.deadlines}</legend>
        <ul className="space-y-3">
          {draft.deadlines.map((d, i) => {
            const at = deadlineAt(d);
            return (
              <li key={d.id} className="rounded-xl p-3 ring-1 ring-inset ring-stone-200 dark:ring-stone-700">
                <div className="grid gap-2 sm:grid-cols-[1fr_1fr]">
                  <div>
                    <label htmlFor={`dk-${d.id}`} className={labelClass}>{f.kind}</label>
                    <select id={`dk-${d.id}`} className={inputClass} value={d.kind} onChange={(e) => setDeadline(d.id, { kind: e.target.value as DeadlineKind })}>
                      {DEADLINE_KINDS.map((k) => <option key={k} value={k}>{t.kind[k]}</option>)}
                    </select>
                  </div>
                  <div>
                    <label htmlFor={`dl-${d.id}`} className={labelClass}>{f.label}</label>
                    <input id={`dl-${d.id}`} maxLength={200} className={inputClass} value={d.label} onChange={(e) => setDeadline(d.id, { label: e.target.value })} />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label htmlFor={`dd-${d.id}`} className={labelClass}>{f.date} *</label>
                      <input id={`dd-${d.id}`} type="date" required className={inputClass} value={d.date} onChange={(e) => setDeadline(d.id, { date: e.target.value })} />
                    </div>
                    <div>
                      <label htmlFor={`dt-${d.id}`} className={labelClass} title={f.timeHint}>{f.time}</label>
                      <input id={`dt-${d.id}`} type="time" className={inputClass} value={d.time ?? ""} title={f.timeHint} onChange={(e) => setDeadline(d.id, { time: e.target.value || null })} />
                    </div>
                  </div>
                  <div>
                    <label htmlFor={`dz-${d.id}`} className={labelClass}>{f.timezone}</label>
                    <select id={`dz-${d.id}`} className={inputClass} value={d.timezone} onChange={(e) => setDeadline(d.id, { timezone: e.target.value })}>
                      {zones(d.timezone).map((z) => <option key={z} value={z}>{zoneLabel(z)}</option>)}
                    </select>
                  </div>
                </div>
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-stone-500">
                  <span>
                    {at ? `= ${formatDeadline(at, "Asia/Ho_Chi_Minh", t.locale)}` : ""}
                    {at && !d.time ? ` (${t.endOfDay})` : ""}
                  </span>
                  <span className="flex items-center gap-3">
                    <label className="flex items-center gap-1.5">
                      <input type="checkbox" checked={d.done} onChange={(e) => setDeadline(d.id, { done: e.target.checked })} /> {t.done}
                    </label>
                    <Button size="sm" variant="ghost" aria-label={`${f.remove} ${i + 1}`} onClick={() => set({ deadlines: draft.deadlines.filter((x) => x.id !== d.id) })}>
                      {f.remove}
                    </Button>
                  </span>
                </div>
              </li>
            );
          })}
        </ul>
        <Button size="sm" variant="secondary" className="mt-3" onClick={() => addDeadline()}>+ {f.addDeadline}</Button>
      </fieldset>

      <fieldset>
        <legend className="mb-2 text-sm font-semibold">{f.checklist}</legend>
        <ul className="grid gap-1.5 sm:grid-cols-2">
          {draft.checklist.map((c) => (
            <li key={c.id} className="flex items-center justify-between gap-2 rounded-lg px-2 py-1 hover:bg-stone-50 dark:hover:bg-stone-800/60">
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={c.done} onChange={(e) => set({ checklist: draft.checklist.map((x) => (x.id === c.id ? { ...x, done: e.target.checked } : x)) })} />
                <span className={c.done ? "text-stone-400 line-through" : ""}>{c.label}</span>
              </label>
              <button type="button" aria-label={`${f.remove}: ${c.label}`} className="text-xs text-stone-400 hover:text-red-600" onClick={() => set({ checklist: draft.checklist.filter((x) => x.id !== c.id) })}>✕</button>
            </li>
          ))}
        </ul>
        <div className="mt-2 flex gap-2">
          <input aria-label={f.newItem} placeholder={f.newItem} maxLength={200} className={inputClass} value={newItem} onChange={(e) => setNewItem(e.target.value)} />
          <Button
            size="sm"
            variant="secondary"
            disabled={!newItem.trim()}
            onClick={() => {
              set({ checklist: [...draft.checklist, { id: newId(), label: newItem.trim(), done: false }] });
              setNewItem("");
            }}
          >
            {f.addItem}
          </Button>
        </div>
      </fieldset>

      <div>
        <label htmlFor="phd-notes" className={labelClass}>{f.notes}</label>
        <textarea id="phd-notes" maxLength={20_000} className={cx(inputClass, "min-h-[90px]")} value={draft.notes} onChange={(e) => set({ notes: e.target.value })} />
      </div>

      {error && <Alert tone="error">{error}</Alert>}
      <div className="sticky bottom-0 -mx-6 flex justify-end gap-2 border-t border-stone-200 bg-white px-6 pt-4 dark:border-stone-700 dark:bg-stone-900">
        <Button variant="ghost" onClick={onCancel}>{f.cancel}</Button>
        <Button type="submit" loading={saving}>{f.save}</Button>
      </div>
    </form>
  );
}

const chip = "rounded-lg bg-white p-3 text-left text-sm ring-1 ring-inset ring-stone-200 transition hover:ring-brand-400 disabled:opacity-60 dark:bg-stone-900 dark:ring-stone-700";

function FundingSuggestions({ found, t, draft, onUseStipend, onAddReq, onCovers, onDuration }: {
  found: FundingCandidates;
  t: PhdText;
  draft: PhdOffer;
  onUseStipend: (c: FundingCandidates["stipends"][number]) => void;
  onAddReq: (label: string) => void;
  onCovers: (c: PhdOffer["covers"]) => void;
  onDuration: (n: number) => void;
}) {
  const f = t.form;
  const m = t.money;
  const heading = "mb-2 mt-4 text-xs font-semibold uppercase tracking-wider text-stone-400";
  const newCovers = found.covers.filter((c) => !draft.covers.includes(c));
  return (
    <>
      {found.stipends.length > 0 && (
        <>
          <p className={heading}>{f.moneySuggestions}</p>
          <ul className="space-y-2">
            {found.stipends.map((c, i) => {
              const used = draft.stipendInfo.amount === c.amount && draft.stipendInfo.currency === c.currency && draft.stipendInfo.period === c.period;
              return (
                <li key={i}>
                  <button type="button" disabled={used} className={cx(chip, "w-full")} onClick={() => onUseStipend(c)}>
                    <span className="font-semibold">
                      {formatMoney(c.amount, c.currency, t.locale)}{c.amountMax ? `–${formatMoney(c.amountMax, c.currency, t.locale)}` : ""} {m.period[c.period]}
                    </span>
                    {" · "}{m.basis[c.basis]}{used ? ` · ✓ ${f.added}` : ""}
                    <span className="mt-1 block text-xs text-stone-500">{c.snippet}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </>
      )}
      {(newCovers.length > 0 || (found.durationYears && draft.durationYears !== found.durationYears)) && (
        <div className="mt-3 flex flex-wrap gap-2">
          {newCovers.length > 0 && (
            <button type="button" className={chip} onClick={() => onCovers(found.covers)}>
              {f.coverSuggestions}: <span className="font-semibold">{newCovers.map((c) => m.cover[c]).join(", ")}</span>
            </button>
          )}
          {found.durationYears && draft.durationYears !== found.durationYears && (
            <button type="button" className={chip} onClick={() => onDuration(found.durationYears!)}>{f.durationFound(found.durationYears)}</button>
          )}
        </div>
      )}
      {found.requirements.length > 0 && (
        <>
          <p className={heading}>{f.reqSuggestions}</p>
          <div className="flex flex-wrap gap-2">
            {found.requirements.map((q) => {
              const added = draft.requirements.some((x) => x.label.toLowerCase() === q.label.toLowerCase());
              return (
                <button key={q.label} type="button" disabled={added} title={q.snippet} className={chip} onClick={() => onAddReq(q.label)}>
                  {added ? "✓ " : "+ "}{q.label}
                </button>
              );
            })}
          </div>
        </>
      )}
    </>
  );
}
