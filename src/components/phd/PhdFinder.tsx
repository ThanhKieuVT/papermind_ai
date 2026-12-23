"use client";

import { useEffect, useState, type FormEvent } from "react";
import type { GroupAuthor, ResearchGroups } from "@/lib/api/groups";
import { PHD_COUNTRIES, portalLinks } from "@/lib/phd/portals";
import { suggestTopic } from "@/lib/phd/spell";
import { matchProgrammes, type Programme } from "@/lib/phd/programmes";
import { FACT_KINDS, INFO_CHECKED, PROGRAMME_INFO, type Fact, type KnownDeadline } from "@/lib/phd/programmeInfo";
import { deadlineAt, formatMoney, monthlyStipend } from "@/lib/phd/schedule";
import { formatVnd, toVnd } from "@/lib/fx/rates";
import type { PhdText } from "@/lib/phd/i18n";
import type { Fx } from "@/components/phd/Fx";
import { Alert, Button, Card, Spinner, cx, inputClass, labelClass } from "@/components/ui/primitives";
import { IconExternal, IconSearch } from "@/components/ui/icons";

function countryName(code: string, locale: string): string {
  try {
    return new Intl.DisplayNames([locale], { type: "region" }).of(code) ?? code;
  } catch {
    return code;
  }
}

type GroupsState = { status: "idle" } | { status: "loading" } | { status: "error"; message: string } | { status: "ready"; data: ResearchGroups };

const SINGLE_INSTITUTION = new Set(["ista", "kaust", "oist", "mbzuai", "cls", "imprs-is"]);

function nextOpenDeadline(id: string, now: Date | null): { d: KnownDeadline; at: string } | undefined {
  if (!now) return undefined;
  return (PROGRAMME_INFO[id]?.deadlines ?? [])
    .filter((d) => d.kind === "application" || d.kind === "references")
    .map((d) => ({ d, at: deadlineAt(d) }))
    .filter((x): x is { d: KnownDeadline; at: string } => x.at !== null && new Date(x.at).getTime() > now.getTime())
    .sort((a, b) => a.at.localeCompare(b.at))[0];
}

function Tile({ label, children, tone = "plain" }: { label: string; children: React.ReactNode; tone?: "plain" | "money" | "open" }) {
  return (
    <div
      className={cx(
        "rounded-lg px-2.5 py-2",
        tone === "money" && "bg-[#eef1e6] dark:bg-[#252b1f]",
        tone === "open" && "bg-amber-50 ring-1 ring-inset ring-amber-200 dark:bg-amber-950/40 dark:ring-amber-900",
        tone === "plain" && "bg-stone-50 dark:bg-stone-800/60",
      )}
    >
      <dt className="text-[11px] font-medium uppercase tracking-wide text-stone-400">{label}</dt>
      <dd className="mt-0.5 text-sm leading-snug text-stone-800 dark:text-stone-100">{children}</dd>
    </div>
  );
}

function ConfirmTag({ t }: { t: PhdText }) {
  return <span title={t.finder.toConfirmHint} className="ml-1 whitespace-nowrap rounded-full bg-stone-200/70 px-1.5 py-0.5 text-[10px] font-normal text-stone-500 dark:bg-stone-700 dark:text-stone-300">{t.finder.toConfirm}</span>;
}

function ProgrammeCard({ p, t, fx, lang, now, place, onTrack }: { p: Programme; t: PhdText; fx: Fx; lang: "en" | "vi"; now: Date | null; place: string; onTrack: (p: Programme) => void }) {
  const f = t.finder;
  const info = PROGRAMME_INFO[p.id];
  const [open, setOpen] = useState(false);
  const [showHosts, setShowHosts] = useState(false);
  const next = nextOpenDeadline(p.id, now);
  const days = next && now ? Math.ceil((new Date(next.at).getTime() - now.getTime()) / 86_400_000) : 0;
  const fmtDate = (d: string) => new Intl.DateTimeFormat(t.locale, { dateStyle: "medium" }).format(new Date(`${d}T12:00:00`));

  const st = info?.stipend;
  const monthly = st ? monthlyStipend({ ...st }) : null;
  const lo = st && monthly ? toVnd(monthly.min, st.currency, fx.state.rates, fx.overrides) : null;
  const hi = st && monthly?.max != null ? toVnd(monthly.max, st.currency, fx.state.rates, fx.overrides) : null;
  const original = st ? formatMoney(st.amount, st.currency, t.locale) + (st.amountMax ? ` – ${formatMoney(st.amountMax, st.currency, t.locale)}` : "") + ` ${t.money.period[st.period]}` : "";
  const facts = info ? [...info.facts].sort((a, b) => FACT_KINDS.indexOf(a.kind) - FACT_KINDS.indexOf(b.kind)) : [];

  return (
    <li className="flex flex-col rounded-xl p-3 ring-1 ring-inset ring-stone-200 dark:ring-stone-700">
      <p className="font-semibold text-stone-900 dark:text-white">{p.name}</p>
      <p className="text-xs text-stone-500">{p.provider} · {place}</p>
      {info && (info.hosts.length > 0 || info.hostsNote) && (
        <div className="mt-2 text-sm">
          <span className="text-[11px] font-medium uppercase tracking-wide text-stone-400">🏫 {f.where}</span>
          {info.hosts.length > 0 && (
            <ul className="mt-0.5 flex flex-wrap gap-x-3 gap-y-0.5">
              {(showHosts ? info.hosts : info.hosts.slice(0, 3)).map((h) => (
                <li key={h.name}>
                  <a
                    href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${h.name} ${h.place.en}`)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    title={f.onMap}
                    className="hover:underline"
                  >
                    <span className="font-medium text-stone-800 dark:text-stone-100">{h.name}</span>
                    <span className="text-stone-500"> · 📍 {h.place[lang]}</span>
                  </a>
                </li>
              ))}
              {info.hosts.length > 3 && !showHosts && (
                <li>
                  <button type="button" className="text-xs font-medium text-brand-700 hover:underline dark:text-brand-300" onClick={() => setShowHosts(true)}>{f.moreHosts(info.hosts.length - 3)}</button>
                </li>
              )}
            </ul>
          )}
          {info.hostsNote && <p className="mt-0.5 text-xs text-stone-500">{info.hostsNote[lang]}</p>}
        </div>
      )}

      <dl className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-3">
        <Tile label={f.sumMoney} tone="money">
          {st ? (
            <>
              <span className="font-semibold text-[#4a5539] dark:text-[#c5cdb1]">
                {lo ? `≈ ${formatVnd(lo.vnd, t.locale)}${hi ? ` – ${formatVnd(hi.vnd, t.locale)}` : ""}` : original}
              </span>
              {lo && <span className="block text-xs text-stone-500">{original}{st.basis === "gross" ? ` · ${t.money.basis.gross}` : ""}</span>}
              {info?.stipendSource?.note && <span className="block text-xs text-stone-500">{info.stipendSource.note[lang]}</span>}
              {info?.stipendSource && !info.stipendSource.official && <ConfirmTag t={t} />}
            </>
          ) : info?.payText ? (
            <span className="text-stone-700 dark:text-stone-200">{info.payText[lang]}</span>
          ) : (
            <span className="text-stone-500">{f.notPublished}</span>
          )}
        </Tile>
        <Tile label={f.sumRank}>
          {info?.ranking ? (
            <>
              <a href={info.ranking.source} target="_blank" rel="noopener noreferrer" className="hover:underline">{info.ranking.text[lang]}</a>
              {!info.ranking.official && <ConfirmTag t={t} />}
            </>
          ) : (
            <span className="text-stone-500">{SINGLE_INSTITUTION.has(p.id) ? f.rankNone : f.rankByUni}</span>
          )}
        </Tile>
        <Tile label={f.sumDeadline} tone={next ? "open" : "plain"}>
          {next ? (
            <span className="font-semibold text-amber-800 dark:text-amber-200">
              ⏰ {fmtDate(next.d.date)}
              <span className="block text-xs font-normal">{f.nextDeadline(t.kind[next.d.kind], days)}</span>
            </span>
          ) : (
            <span className="text-stone-600 dark:text-stone-300">{info?.window[lang] ?? f.noInfo}</span>
          )}
        </Tile>
      </dl>

      {info?.requirements && info.requirements.length > 0 && (
        <div className="mt-2.5">
          <p className="text-[11px] font-medium uppercase tracking-wide text-stone-400">{f.sumReqs}</p>
          <p className="mt-1 flex flex-wrap gap-1.5 text-xs">
            {info.requirements.map((r) => <span key={r.en} className="rounded-md bg-sky-50 px-2 py-0.5 text-sky-800 ring-1 ring-inset ring-sky-200 dark:bg-sky-950/40 dark:text-sky-200 dark:ring-sky-900">{r[lang]}</span>)}
          </p>
        </div>
      )}

      <p className="mt-2.5 flex flex-wrap gap-1.5 text-xs">
        <span className="rounded-full bg-[#e9ecdf] px-2 py-0.5 font-medium text-[#3d4432] dark:bg-[#2a3022] dark:text-[#dfe4d2]">{p.fullyFunded ? f.fullyFunded : f.partlyFunded}</span>
        <span className="rounded-full bg-stone-100 px-2 py-0.5 text-stone-600 dark:bg-stone-800 dark:text-stone-300">{f.fit[p.field]}</span>
        {p.covers.map((c) => <span key={c} className="rounded-full px-2 py-0.5 text-stone-500 ring-1 ring-inset ring-stone-200 dark:ring-stone-700">✓ {t.money.cover[c]}</span>)}
      </p>
      <p className="mt-2 flex-1 text-sm text-stone-600 dark:text-stone-300">{p.note[lang]}</p>

      {facts.length > 0 && (
        <div className="mt-2">
          <button type="button" aria-expanded={open} className="text-xs font-medium text-brand-700 hover:underline dark:text-brand-300" onClick={() => setOpen((v) => !v)}>
            {open ? `▴ ${f.hideDetails}` : `▾ ${f.details(facts.length)}`}
          </button>
          {open && (
            <dl className="mt-2 space-y-1.5 border-t border-stone-100 pt-2 text-sm dark:border-stone-800">
              {facts.map((fact: Fact, i) => (
                <div key={i} className="grid grid-cols-[6rem_1fr] gap-2">
                  <dt className="text-xs font-medium uppercase tracking-wide text-stone-400">{f.factKind[fact.kind]}</dt>
                  <dd className="text-stone-700 dark:text-stone-200">
                    {fact.text[lang]}{" "}
                    <a href={fact.source} target="_blank" rel="noopener noreferrer" className="whitespace-nowrap text-xs text-brand-700 hover:underline dark:text-brand-300">[{f.source}]</a>
                    {!fact.official && <ConfirmTag t={t} />}
                  </dd>
                </div>
              ))}
            </dl>
          )}
        </div>
      )}

      <p className="mt-2.5 flex items-center gap-3 text-xs">
        <a href={p.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-medium text-brand-700 hover:underline dark:text-brand-300">{f.official} <IconExternal size={13} /></a>
        <Button size="sm" variant="secondary" onClick={() => onTrack(p)}>+ {f.track}</Button>
      </p>
    </li>
  );
}

export function PhdFinder({ t, fx, initialTopic, onSave, onPaste, onTrack }: { t: PhdText; fx: Fx; initialTopic: string; onSave: (a: { university: string; supervisor: string; country: string; topic: string }) => void; onPaste: (text: string) => void; onTrack: (p: Programme) => void }) {
  const f = t.finder;
  const [topic, setTopic] = useState(initialTopic);
  const [country, setCountry] = useState("");
  const [query, setQuery] = useState<{ topic: string; country: string } | null>(null);
  const [groups, setGroups] = useState<GroupsState>({ status: "idle" });
  const [pasted, setPasted] = useState("");
  const [allProgrammes, setAllProgrammes] = useState(false);
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => setNow(new Date()), []);
  const lang = t.locale.startsWith("vi") ? "vi" : "en";
  const suggestion = query ? suggestTopic(query.topic) : null;
  const runWith = (value: string) => {
    setTopic(value);
    setQuery({ topic: value, country });
  };

  useEffect(() => {
    if (initialTopic) setTopic(initialTopic);
  }, [initialTopic]);

  useEffect(() => {
    if (!query) return;
    const controller = new AbortController();
    setGroups({ status: "loading" });
    const p = new URLSearchParams({ topic: query.topic });
    if (query.country) p.set("country", query.country);
    fetch(`/api/phd/groups?${p.toString()}`, { signal: controller.signal })
      .then(async (r) => {
        const body: unknown = await r.json();
        if (!r.ok) throw new Error((body as { error?: { message?: string } })?.error?.message ?? "Search failed.");
        setGroups({ status: "ready", data: body as ResearchGroups });
      })
      .catch((e: unknown) => {
        if (!controller.signal.aborted) setGroups({ status: "error", message: e instanceof Error ? e.message : String(e) });
      });
    return () => controller.abort();
  }, [query]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (topic.trim().length >= 2) setQuery({ topic: topic.trim(), country });
  };

  const name = (code: string | null) => (code ? countryName(code, t.locale) : "");
  const links = query ? portalLinks(query.topic, query.country ? countryName(query.country, "en") : null, query.country || null) : [];
  const saveAuthor = (a: GroupAuthor) => onSave({ university: a.institution ?? "", supervisor: a.name, country: name(a.country), topic: query?.topic ?? "" });

  return (
    <Card className="mb-6 !p-4 sm:!p-5">
      <h2 className="flex items-center gap-2 font-semibold"><IconSearch size={18} /> {f.title}</h2>
      <p className="mt-1 text-sm text-stone-500">{f.hint}</p>
      <form onSubmit={submit} className="mt-3 grid gap-3 md:grid-cols-[1fr_14rem_auto] md:items-end">
        <div>
          <label htmlFor="finder-topic" className={labelClass}>{f.topic}</label>
          <input id="finder-topic" className={inputClass} maxLength={100} value={topic} placeholder={f.topicPlaceholder} onChange={(e) => setTopic(e.target.value)} />
        </div>
        <div>
          <label htmlFor="finder-country" className={labelClass}>{f.country}</label>
          <select id="finder-country" className={inputClass} value={country} onChange={(e) => setCountry(e.target.value)}>
            <option value="">{f.anyCountry}</option>
            {PHD_COUNTRIES.map((c) => ({ c, n: countryName(c, t.locale) })).sort((a, b) => a.n.localeCompare(b.n, t.locale)).map(({ c, n }) => <option key={c} value={c}>{n}</option>)}
          </select>
        </div>
        <Button type="submit" disabled={topic.trim().length < 2}>{f.search}</Button>
      </form>

      {suggestion && (
        <p className="mt-3 text-sm">
          {f.didYouMean}{" "}
          <button type="button" className="font-semibold text-brand-700 underline dark:text-brand-300" onClick={() => runWith(suggestion)}>{suggestion}</button>?
        </p>
      )}

      {query && (
        <>
          {(() => {
            const matched = matchProgrammes(suggestion ?? query.topic, query.country || null);
            // Programmes with a deadline still open come first (stable within each group).
            const programmes = [...matched.filter((p) => nextOpenDeadline(p.id, now)), ...matched.filter((p) => !nextOpenDeadline(p.id, now))];
            const shown = allProgrammes ? programmes : programmes.slice(0, 6);
            return (
              <div className="mt-5">
                <p className="text-xs font-semibold uppercase tracking-wider text-stone-400">{f.scholarships(programmes.length)}</p>
                <p className="mt-1 text-xs text-stone-400">{programmes.length ? f.scholarshipsHint : f.scholarshipsNone}</p>
                <ul className="mt-3 grid gap-3 md:grid-cols-2">
                  {shown.map((p) => (
                    <ProgrammeCard key={p.id} p={p} t={t} fx={fx} lang={lang} now={now} onTrack={onTrack} place={p.countries.map((c) => (c === "EU" ? (lang === "vi" ? "châu Âu" : "Europe") : name(c))).join(", ")} />
                  ))}
                </ul>
                {programmes.length > 6 && (
                  <button type="button" className="mt-2 text-sm font-medium text-brand-700 hover:underline dark:text-brand-300" onClick={() => setAllProgrammes((v) => !v)}>
                    {allProgrammes ? f.showLess : f.showAll(programmes.length)}
                  </button>
                )}
                {programmes.length > 0 && <p className="mt-2 text-xs text-stone-400">{f.checked(new Intl.DateTimeFormat(t.locale, { dateStyle: "long" }).format(new Date(`${INFO_CHECKED}T12:00:00`)))}</p>}
              </div>
            );
          })()}

          <p className="mb-2 mt-6 text-xs font-semibold uppercase tracking-wider text-stone-400">{f.portals}</p>
          <div className="flex flex-wrap gap-2">
            {links.map((l) => (
              <a key={l.name} href={l.url} target="_blank" rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-[13px] font-medium text-stone-700 ring-1 ring-inset ring-stone-200 transition hover:ring-brand-400 dark:bg-stone-900 dark:text-stone-200 dark:ring-stone-700">
                {l.name} <span className="text-xs font-normal text-stone-400">{f.note[l.note]}</span> <IconExternal size={13} />
              </a>
            ))}
          </div>
          <p className="mt-1 text-xs text-stone-400">{f.portalsHint}</p>

          <div className="mt-4 rounded-xl bg-[#f3f5ec] p-4 dark:bg-[#22271c]">
            <p className="text-sm font-semibold">{f.foundOne}</p>
            <p className="mt-1 text-xs text-stone-600 dark:text-stone-300">{f.foundOneHint}</p>
            <textarea aria-label={f.foundOne} maxLength={100_000} className={cx(inputClass, "mt-2 min-h-[90px]")} placeholder={f.pastePlaceholder} value={pasted} onChange={(e) => setPasted(e.target.value)} />
            <Button size="sm" className="mt-2" disabled={pasted.trim().length < 20} onClick={() => { onPaste(pasted); setPasted(""); }}>{f.read}</Button>
          </div>

          <div className="mt-5">
            {groups.status === "loading" && <Spinner label={f.loading} />}
            {groups.status === "error" && <Alert tone="warning">{groups.message}</Alert>}
            {groups.status === "ready" && (
              <>
                <p className="text-xs font-semibold uppercase tracking-wider text-stone-400">{f.groups(groups.data.sinceYear)}</p>
                <p className="mt-1 text-xs text-stone-400">{f.groupsHint}</p>
                {groups.data.totalWorks < 100 && <Alert tone="warning" className="mt-2">{f.fewResults(groups.data.totalWorks)}</Alert>}
                {groups.data.method === "topics" && <p className="mt-1 text-xs text-stone-400">{f.byTopics(groups.data.matchedTopics.join(", "))}</p>}
                {groups.data.authors.length === 0 && groups.data.institutions.length === 0 ? (
                  <p className="mt-3 text-sm text-stone-500">{f.none}</p>
                ) : (
                  <div className="mt-3 grid gap-5 lg:grid-cols-[2fr_1fr]">
                    <div>
                      <p className="mb-1 text-sm font-semibold">{f.researchers}</p>
                      <ul className="divide-y divide-stone-100 dark:divide-stone-800">
                        {groups.data.authors.map((a) => (
                          <li key={a.id} className="py-2 text-sm">
                            <div className="min-w-0">
                              <p className="font-medium text-stone-900 dark:text-white">{a.name}</p>
                              <p className="text-xs text-stone-500">
                                {[a.institution, name(a.country)].filter(Boolean).join(" · ") || "—"} · {f.works(a.works)}{a.hIndex ? ` · ${f.hIndex(a.hIndex)}` : ""}
                              </p>
                            </div>
                            <span className="mt-1 flex flex-wrap items-center gap-3 text-xs">
                              <a className="font-medium text-brand-700 hover:underline dark:text-brand-300" target="_blank" rel="noopener noreferrer" href={`https://scholar.google.com/scholar?q=${encodeURIComponent(`author:"${a.name}" ${query.topic}`)}`}>{f.scholar}</a>
                              <a className="font-medium text-brand-700 hover:underline dark:text-brand-300" target="_blank" rel="noopener noreferrer" href={a.url}>{f.profile}</a>
                              <Button size="sm" variant="secondary" onClick={() => saveAuthor(a)}>+ {f.save}</Button>
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                    <div>
                      <p className="mb-1 text-sm font-semibold">{f.institutions}</p>
                      <ul className="divide-y divide-stone-100 dark:divide-stone-800">
                        {groups.data.institutions.map((i) => (
                          <li key={i.id} className="flex items-center justify-between gap-2 py-2 text-sm">
                            <a href={i.url} target="_blank" rel="noopener noreferrer" className="min-w-0 hover:underline">
                              <span className="block truncate font-medium">{i.name}</span>
                              <span className="block text-xs text-stone-500">{name(i.country)}</span>
                            </a>
                            <span className="whitespace-nowrap text-xs text-stone-500">{f.works(i.works)}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </>
      )}
    </Card>
  );
}
