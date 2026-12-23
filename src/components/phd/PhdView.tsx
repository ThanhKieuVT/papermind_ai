"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { usePhdOffers } from "@/hooks/usePhd";
import { useNow } from "@/hooks/useVenues";
import { PHD_GROUP_ORDER, deadlineAt, formatMoney, groupStatuses, matchesText, monthlyStipend, offerStatus, requirementSummary, type OfferStatus } from "@/lib/phd/schedule";
import { offerEvents } from "@/lib/phd/calendar";
import { PHD_TEXT, type PhdText } from "@/lib/phd/i18n";
import type { PhdOffer, PhdStatus } from "@/lib/phd/types";
import { deleteOffer, importOffersJson, offersToJson, saveOffer } from "@/lib/storage/phd";
import { TIMEZONE_OPTIONS, formatDeadline } from "@/lib/venues/format";
import { TIMEZONE_LABELS_VI, VENUE_TEXT, useVenueLang, type Lang } from "@/lib/venues/i18n";
import { buildIcs } from "@/lib/venues/calendar";
import { downloadText } from "@/lib/export/markdown";
import { Alert, Badge, Button, EmptyState, Spinner, cx, inputClass, labelClass } from "@/components/ui/primitives";
import { Dialog } from "@/components/ui/Dialog";
import { useToast } from "@/components/ui/Toast";
import { IconDownload, IconExternal, IconSearch, IconUpload } from "@/components/ui/icons";
import { Countdown } from "@/components/venues/VenueParts";
import { PhdForm, emptyOffer } from "@/components/phd/PhdForm";
import { FxPanel, VndLine, type Fx } from "@/components/phd/Fx";
import { PhdFinder } from "@/components/phd/PhdFinder";
import { PROGRAMME_INFO } from "@/lib/phd/programmeInfo";
import { useFxOverrides, useFxRates } from "@/hooks/useFx";

const TZ_KEY = "papermind:venue-timezone";

const STATUS_TONE: Record<PhdStatus, "neutral" | "blue" | "green" | "amber" | "red" | "violet"> = {
  interested: "neutral",
  contacting: "blue",
  preparing: "blue",
  submitted: "violet",
  interview: "amber",
  offer: "green",
  accepted: "green",
  declined: "neutral",
  rejected: "red",
  withdrawn: "neutral",
};

function OfferCard({ s, t, lang, zone, fx, onEdit, onDelete, onToggleDeadline }: {
  s: OfferStatus;
  fx: Fx;
  t: PhdText;
  lang: Lang;
  zone: string;
  onEdit: () => void;
  onDelete: () => void;
  onToggleDeadline: (id: string, done: boolean) => void;
}) {
  const o = s.offer;
  const [open, setOpen] = useState(false);
  const all = o.deadlines
    .map((d) => ({ d, at: s.upcoming.find((u) => u.deadline.id === d.id)?.at ?? null }))
    .sort((a, b) => a.d.date.localeCompare(b.d.date) || (a.d.time ?? "23:59").localeCompare(b.d.time ?? "23:59"));
  const money = monthlyStipend(o.stipendInfo);
  const cur = o.stipendInfo.currency;
  const fmt = (n: number) => formatMoney(n, cur, t.locale);
  const reqs = requirementSummary(o);
  const pct = s.checklistTotal ? Math.round((s.checklistDone / s.checklistTotal) * 100) : 0;
  return (
    <article className="rounded-2xl border border-stone-200/80 bg-white p-4 shadow-sm dark:border-stone-800 dark:bg-stone-900 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="font-semibold text-stone-900 dark:text-white">{o.university}</h3>
          <p className="text-sm text-stone-500 dark:text-stone-400">
            {[o.program, o.supervisor, o.country].filter(Boolean).join(" · ") || "—"}
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            <Badge tone={STATUS_TONE[o.status]}>{t.status[o.status]}</Badge>
            <Badge tone={o.funding === "full" ? "green" : o.funding === "unknown" ? "neutral" : "amber"}>{t.funding[o.funding]}</Badge>
            {reqs.not_met > 0 && <Badge tone="red">{t.req.missing(reqs.not_met)}</Badge>}
            {s.overdue.length > 0 && <Badge tone="red" title={t.overdueHint}>⚠ {t.overdue(s.overdue.length)}</Badge>}
          </div>
        </div>
        <div className="text-right">
          {s.next ? (
            <>
              <p className="text-xs text-stone-500">{t.next}: {s.next.deadline.label || t.kind[s.next.deadline.kind]}</p>
              <Countdown at={s.next.at} t={VENUE_TEXT[lang]} className="text-lg" />
              <p className="text-xs text-stone-500">{formatDeadline(s.next.at, zone, t.locale)}</p>
            </>
          ) : (
            <p className="text-sm text-stone-400">{t.groups[s.group === "closed" ? "closed" : "tba"]}</p>
          )}
        </div>
      </div>

      {(money || o.covers.length > 0 || o.durationYears || o.stipend) && (
        <div className="mt-3 rounded-xl bg-[#f3f5ec] px-3 py-2 text-sm dark:bg-[#22271c]">
          {money && (
            <p>
              <span className="font-semibold text-stone-900 dark:text-white">
                {fmt(o.stipendInfo.amount!)}{o.stipendInfo.amountMax ? `–${fmt(o.stipendInfo.amountMax)}` : ""}
              </span>{" "}
              {t.money.period[o.stipendInfo.period]} · {t.money.basis[o.stipendInfo.basis]}
              {o.stipendInfo.period === "year" && <span className="text-stone-500"> ({t.money.monthlyEq(fmt(money.min) + (money.max ? `–${fmt(money.max)}` : ""))})</span>}
              {o.durationYears ? <span className="text-stone-500"> · {t.money.years(o.durationYears)}</span> : null}
            </p>
          )}
          <VndLine info={o.stipendInfo} years={o.durationYears} fx={fx} t={t} />
          {!money && o.durationYears ? <p className="text-stone-500">{t.money.years(o.durationYears)}</p> : null}
          {o.covers.length > 0 && (
            <p className="mt-1 flex flex-wrap gap-1.5 text-xs">
              {o.covers.map((c) => <span key={c} className="rounded-full bg-white px-2 py-0.5 ring-1 ring-inset ring-stone-200 dark:bg-stone-900 dark:ring-stone-700">✓ {t.money.cover[c]}</span>)}
            </p>
          )}
          {o.stipend && <p className="mt-1 text-xs text-stone-500">{o.stipend}</p>}
        </div>
      )}

      {o.requirements.length > 0 && (
        <div className="mt-3">
          <p className="text-xs text-stone-500">{t.req.summary(reqs.met, o.requirements.length)}</p>
          <ul className="mt-1 flex flex-wrap gap-1.5">
            {o.requirements.map((q) => (
              <li key={q.id} title={t.req.status[q.status]} className={cx(
                "rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset",
                q.status === "met" && "bg-emerald-50 text-emerald-800 ring-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-200 dark:ring-emerald-500/30",
                q.status === "partial" && "bg-amber-50 text-amber-800 ring-amber-200 dark:bg-amber-500/10 dark:text-amber-200 dark:ring-amber-500/30",
                q.status === "not_met" && "bg-red-50 text-red-700 ring-red-200 dark:bg-red-500/10 dark:text-red-200 dark:ring-red-500/30",
                q.status === "unknown" && "bg-stone-50 text-stone-600 ring-stone-200 dark:bg-stone-800 dark:text-stone-300 dark:ring-stone-700",
              )}>
                {q.status === "met" ? "✓" : q.status === "partial" ? "◐" : q.status === "not_met" ? "✗" : "?"} {q.label}
              </li>
            ))}
          </ul>
        </div>
      )}

      {s.checklistTotal > 0 && (
        <div className="mt-3">
          <div className="flex justify-between text-xs text-stone-500"><span>{t.checklistProgress(s.checklistDone, s.checklistTotal)}</span><span>{pct}%</span></div>
          <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-stone-100 dark:bg-stone-800" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={t.checklist}>
            <div className="h-full rounded-full bg-brand-500" style={{ width: `${pct}%` }} />
          </div>
        </div>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-2">
        {all.length > 0 && (
          <Button size="sm" variant="ghost" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
            {open ? "▾" : "▸"} {t.allDeadlines} ({all.length})
          </Button>
        )}
        {o.url && (
          <a href={o.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-[13px] font-medium text-brand-700 hover:underline dark:text-brand-300">
            {t.open} <IconExternal size={14} />
          </a>
        )}
        <span className="ml-auto flex gap-1">
          <Button size="sm" variant="secondary" onClick={onEdit}>{t.edit}</Button>
          <Button size="sm" variant="ghost" onClick={onDelete}>{t.delete}</Button>
        </span>
      </div>

      {open && (
        <ul className="mt-2 divide-y divide-stone-100 text-sm dark:divide-stone-800">
          {all.map(({ d, at }) => {
            const overdue = s.overdue.some((x) => x.deadline.id === d.id);
            return (
              <li key={d.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={d.done} onChange={(e) => onToggleDeadline(d.id, e.target.checked)} aria-label={`${t.markDone}: ${d.label || t.kind[d.kind]}`} />
                  <span className={cx(d.done && "text-stone-400 line-through", overdue && "text-red-700 dark:text-red-300")}>
                    {d.label || t.kind[d.kind]}
                  </span>
                </label>
                <span className="text-xs text-stone-500">
                  {d.date}{d.time ? ` ${d.time}` : ` (${t.endOfDay})`} · {d.timezone}
                  {at ? <> · <Countdown at={at} t={VENUE_TEXT[lang]} /></> : !d.done && <> · {t.passed}</>}
                </span>
              </li>
            );
          })}
        </ul>
      )}
      {o.notes && <p className="mt-3 whitespace-pre-wrap rounded-lg bg-stone-50 p-3 text-sm text-stone-600 dark:bg-stone-800/50 dark:text-stone-300">{o.notes}</p>}
    </article>
  );
}

export function PhdView() {
  const state = usePhdOffers();
  const notify = useToast();
  const now = useNow(60_000);
  const [lang, setLang] = useVenueLang();
  const t = PHD_TEXT[lang];
  const [zone, setZone] = useState("local");
  const [text, setText] = useState("");
  const [showClosed, setShowClosed] = useState(false);
  const [editing, setEditing] = useState<PhdOffer | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [pasteText, setPasteText] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const fxState = useFxRates();
  const [overrides, setOverride] = useFxOverrides();
  const fx: Fx = { state: fxState, overrides };

  useEffect(() => {
    try {
      const saved = localStorage.getItem(TZ_KEY);
      if (saved && TIMEZONE_OPTIONS.some((o) => o.value === saved)) setZone(saved);
    } catch {
      // ignore
    }
  }, []);
  const changeZone = (z: string) => {
    setZone(z);
    try {
      localStorage.setItem(TZ_KEY, z);
    } catch {
      // ignore
    }
  };

  const minute = Math.floor(now.getTime() / 60_000);
  const statuses = useMemo(
    () => (state.status === "ready" ? state.offers.map((o) => offerStatus(o, new Date(minute * 60_000))) : []),
    [state, minute],
  );
  const visible = statuses.filter((s) => matchesText(s.offer, text));
  const groups = groupStatuses(visible);
  const order = PHD_GROUP_ORDER.filter((g) => g !== "closed" || showClosed);
  const events = offerEvents(visible, t.kind, t.calendarNote);

  const save = async (offer: PhdOffer) => {
    await saveOffer(offer);
    setEditing(null);
    notify(t.saved);
  };
  const remove = async (o: PhdOffer) => {
    if (!window.confirm(t.confirmDelete(o.university))) return;
    await deleteOffer(o.id);
    notify(t.deleted, "info");
  };
  const toggleDeadline = async (o: PhdOffer, id: string, done: boolean) => {
    await saveOffer({ ...o, deadlines: o.deadlines.map((d) => (d.id === id ? { ...d, done } : d)) });
  };
  const importFile = async (file: File) => {
    try {
      const r = await importOffersJson(await file.text());
      notify(t.imported(r.imported, r.skipped));
    } catch (e) {
      notify(e instanceof Error ? e.message : String(e), "error");
    }
  };
  const tzLabel = (value: string, en: string) => (lang === "vi" ? TIMEZONE_LABELS_VI[value] ?? en : en);
  const stamp = () => new Date().toISOString().slice(0, 10);

  return (
    <div lang={lang}>
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-semibold tracking-tight text-stone-900 dark:text-white">{t.title}</h1>
          <p className="mt-1.5 max-w-3xl text-[15px] leading-relaxed text-stone-500 dark:text-stone-400">{t.description}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div role="radiogroup" aria-label="Language" className="inline-flex rounded-lg bg-white p-1 ring-1 ring-stone-200 dark:bg-stone-900 dark:ring-stone-700">
            {(["en", "vi"] as Lang[]).map((l) => (
              <button key={l} type="button" role="radio" aria-checked={lang === l} onClick={() => setLang(l)}
                className={cx("rounded-md px-2.5 py-1 text-[13px] font-medium transition", lang === l ? "bg-brand-600 text-white dark:bg-brand-500" : "text-stone-600 dark:text-stone-300")}>
                {l.toUpperCase()}
              </button>
            ))}
          </div>
          <Button onClick={() => { setIsNew(true); setPasteText(""); setEditing(emptyOffer(t)); }}>+ {t.add}</Button>
        </div>
      </div>

      {state.status === "loading" && <Spinner label="…" />}
      {state.status === "error" && <Alert tone="error">{state.message}</Alert>}

      {state.status === "ready" && (
        <>
          <div className="mb-6 grid gap-3 rounded-2xl border border-stone-200/80 bg-white p-4 shadow-sm dark:border-stone-800 dark:bg-stone-900 sm:p-5 md:grid-cols-[1fr_15rem_auto]">
            <div>
              <label htmlFor="phd-search" className={labelClass}>{t.search}</label>
              <div className="relative">
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-stone-400"><IconSearch size={17} /></span>
                <input id="phd-search" type="search" className={`${inputClass} pl-10`} value={text} onChange={(e) => setText(e.target.value)} placeholder={t.searchPlaceholder} />
              </div>
            </div>
            <div>
              <label htmlFor="phd-tz" className={labelClass}>{t.showTimesIn}</label>
              <select id="phd-tz" className={inputClass} value={zone} onChange={(e) => changeZone(e.target.value)}>
                {TIMEZONE_OPTIONS.map((o) => <option key={o.value} value={o.value}>{tzLabel(o.value, o.label)}</option>)}
              </select>
            </div>
            <div className="flex flex-wrap items-end gap-2">
              <Button variant="secondary" size="sm" disabled={events.length === 0} onClick={() => downloadText(`papermind-phd-deadlines-${stamp()}.ics`, buildIcs(events), "text/calendar")}>
                <IconDownload size={15} /> {t.exportIcs}
              </Button>
              <Button variant="secondary" size="sm" disabled={state.offers.length === 0} onClick={() => downloadText(`papermind-phd-${stamp()}.json`, offersToJson(state.offers), "application/json")}>
                {t.exportJson}
              </Button>
              <Button variant="secondary" size="sm" onClick={() => fileRef.current?.click()}><IconUpload size={15} /> {t.importJson}</Button>
              <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) void importFile(f); e.target.value = ""; }} />
            </div>
          </div>

          {visible.length === 0 && text.trim() && <Alert tone="info" className="mb-4">{t.finder.noSaved(text.trim())}</Alert>}
          <PhdFinder
            t={t}
            fx={fx}
            initialTopic={visible.length === 0 ? text.trim() : ""}
            onSave={(a) => {
              setIsNew(true);
              setPasteText("");
              setEditing({ ...emptyOffer(t), university: a.university, supervisor: a.supervisor, country: a.country, program: a.topic, notes: "" });
            }}
            onTrack={(p) => {
              setIsNew(true);
              setPasteText("");
              const base = emptyOffer(t);
              const info = PROGRAMME_INFO[p.id];
              setEditing({
                ...base,
                university: info?.hosts.length === 1 ? info.hosts[0]!.name : p.provider,
                program: p.name,
                country: p.countries.filter((c) => c !== "EU").map((c) => new Intl.DisplayNames([t.locale], { type: "region" }).of(c) ?? c).join(", "),
                url: p.url,
                funding: p.fullyFunded ? "full" : "unknown",
                covers: p.covers,
                ...(info?.stipend ? { stipendInfo: { ...info.stipend } } : {}),
                durationYears: info?.durationYears ?? null,
                deadlines: (info?.deadlines ?? [])
                  .filter((d) => { const at = deadlineAt(d); return at !== null && new Date(at).getTime() > Date.now(); })
                  .map((d) => ({ ...d, id: crypto.randomUUID(), done: false })),
                requirements: (info?.requirements ?? []).map((r) => ({ id: crypto.randomUUID(), label: r[lang], status: "unknown" as const })),
                notes: [p.note[lang], ...(info?.facts ?? []).map((x) => `• ${x.text[lang]} (${x.source})`)].join("\n"),
              });
            }}
            onPaste={(text) => {
              setIsNew(true);
              setPasteText(text);
              setEditing(emptyOffer(t));
            }}
          />

          {statuses.length === 0 && !text.trim() && (
            <EmptyState title={t.emptyTitle} action={<Button onClick={() => { setIsNew(true); setPasteText(""); setEditing(emptyOffer(t)); }}>+ {t.add}</Button>}>{t.emptyBody}</EmptyState>
          )}

          {state.offers.some((o) => o.stipendInfo.amount !== null) && <FxPanel offers={state.offers} fx={fx} onOverride={setOverride} t={t} />}

          {order.filter((g) => groups[g].length > 0).map((g) => (
            <section key={g} className="mb-8" aria-labelledby={`phd-group-${g}`}>
              <h2 id={`phd-group-${g}`} className="mb-3 flex items-center gap-2 text-sm font-semibold text-stone-900 dark:text-white">
                {t.groups[g]}
                <span className="rounded-full bg-stone-100 px-2 py-0.5 text-xs font-medium text-stone-600 dark:bg-stone-800 dark:text-stone-300">{groups[g].length}</span>
              </h2>
              <ul className="space-y-3">
                {groups[g].map((s) => (
                  <li key={s.offer.id}>
                    <OfferCard
                      s={s}
                      t={t}
                      lang={lang}
                      zone={zone}
                      fx={fx}
                      onEdit={() => { setIsNew(false); setEditing(s.offer); }}
                      onDelete={() => void remove(s.offer)}
                      onToggleDeadline={(id, done) => void toggleDeadline(s.offer, id, done)}
                    />
                  </li>
                ))}
              </ul>
            </section>
          ))}

          {groups.closed.length > 0 && (
            <label className="flex items-center gap-2 text-sm text-stone-600 dark:text-stone-300">
              <input type="checkbox" checked={showClosed} onChange={(e) => setShowClosed(e.target.checked)} /> {t.showClosed} ({groups.closed.length})
            </label>
          )}

          <p className="mt-8 border-t border-stone-200 pt-4 text-xs leading-relaxed text-stone-400 dark:border-stone-800">{t.privacy}</p>
        </>
      )}

      <Dialog open={editing !== null} onClose={() => setEditing(null)} title={isNew ? t.form.titleAdd : t.form.titleEdit} wide>
        {editing && <PhdForm key={editing.id} initial={editing} t={t} fx={fx} initialPaste={isNew ? pasteText : ""} onSave={save} onCancel={() => setEditing(null)} />}
      </Dialog>
    </div>
  );
}
