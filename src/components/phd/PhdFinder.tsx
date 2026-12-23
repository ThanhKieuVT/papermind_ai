"use client";

import { useEffect, useState, type FormEvent } from "react";
import type { GroupAuthor, ResearchGroups } from "@/lib/api/groups";
import { PHD_COUNTRIES, portalLinks } from "@/lib/phd/portals";
import { suggestTopic } from "@/lib/phd/spell";
import { matchProgrammes, type Programme } from "@/lib/phd/programmes";
import { FACT_KINDS, INFO_CHECKED, PROGRAMME_INFO, type Fact } from "@/lib/phd/programmeInfo";
import { deadlineAt } from "@/lib/phd/schedule";
import type { PhdText } from "@/lib/phd/i18n";
import { VndLine, type Fx } from "@/components/phd/Fx";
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

function ProgrammeFacts({ p, t, fx, lang, now }: { p: Programme; t: PhdText; fx: Fx; lang: "en" | "vi"; now: Date | null }) {
  const f = t.finder;
  const info = PROGRAMME_INFO[p.id];
  if (!info || info.facts.length === 0) return <p className="mt-2 text-xs text-stone-400">{f.noInfo}</p>;
  const facts = [...info.facts].sort((a, b) => FACT_KINDS.indexOf(a.kind) - FACT_KINDS.indexOf(b.kind));
  const next = now
    ? (info.deadlines ?? [])
        .map((d) => ({ d, at: deadlineAt(d) }))
        .filter((x): x is { d: (typeof x)["d"]; at: string } => x.at !== null && new Date(x.at).getTime() > now.getTime())
        .sort((a, b) => a.at.localeCompare(b.at))[0]
    : undefined;
  const days = next ? Math.ceil((new Date(next.at).getTime() - (now?.getTime() ?? 0)) / 86_400_000) : 0;
  return (
    <div className="mt-2 space-y-1.5">
      {next && (
        <p className="inline-flex rounded-full bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-800 ring-1 ring-inset ring-amber-200 dark:bg-amber-950/40 dark:text-amber-200 dark:ring-amber-900">
          ⏰ {f.nextDeadline(t.kind[next.d.kind], days)} · {new Intl.DateTimeFormat(t.locale, { dateStyle: "medium" }).format(new Date(`${next.d.date}T12:00:00`))}
        </p>
      )}
      <dl className="space-y-1.5 text-sm">
        {facts.map((fact: Fact, i) => (
          <div key={i} className="grid grid-cols-[6.5rem_1fr] gap-2">
            <dt className="text-xs font-medium uppercase tracking-wide text-stone-400">{f.factKind[fact.kind]}</dt>
            <dd className="text-stone-700 dark:text-stone-200">
              {fact.text[lang]}{" "}
              <a href={fact.source} target="_blank" rel="noopener noreferrer" className="whitespace-nowrap text-xs text-brand-700 hover:underline dark:text-brand-300">[{f.source}]</a>
              {!fact.official && (
                <span title={f.toConfirmHint} className="ml-1 whitespace-nowrap rounded-full bg-stone-100 px-1.5 py-0.5 text-[11px] text-stone-500 dark:bg-stone-800 dark:text-stone-400">{f.toConfirm}</span>
              )}
              {fact.kind === "money" && info.stipend && fact === facts.find((x) => x.kind === "money") && (
                <VndLine info={{ ...info.stipend, basis: "unknown" }} years={info.durationYears ?? null} fx={fx} t={t} className="mt-0.5 text-xs" />
              )}
            </dd>
          </div>
        ))}
      </dl>
    </div>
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
            const programmes = matchProgrammes(suggestion ?? query.topic, query.country || null);
            const shown = allProgrammes ? programmes : programmes.slice(0, 6);
            return (
              <div className="mt-5">
                <p className="text-xs font-semibold uppercase tracking-wider text-stone-400">{f.scholarships(programmes.length)}</p>
                <p className="mt-1 text-xs text-stone-400">{programmes.length ? f.scholarshipsHint : f.scholarshipsNone}</p>
                <ul className="mt-3 grid gap-3 md:grid-cols-2">
                  {shown.map((p) => (
                    <li key={p.id} className="flex flex-col rounded-xl p-3 ring-1 ring-inset ring-stone-200 dark:ring-stone-700">
                      <p className="font-semibold text-stone-900 dark:text-white">{p.name}</p>
                      <p className="text-xs text-stone-500">{p.provider} · {p.countries.map((c) => (c === "EU" ? (lang === "vi" ? "châu Âu" : "Europe") : name(c))).join(", ")}</p>
                      <p className="mt-1.5 text-sm text-stone-600 dark:text-stone-300">{p.note[lang]}</p>
                      <div className="flex-1"><ProgrammeFacts p={p} t={t} fx={fx} lang={lang} now={now} /></div>
                      <p className="mt-2 flex flex-wrap gap-1.5 text-xs">
                        <span className="rounded-full bg-[#e9ecdf] px-2 py-0.5 font-medium text-[#3d4432] dark:bg-[#2a3022] dark:text-[#dfe4d2]">{p.fullyFunded ? f.fullyFunded : f.partlyFunded}</span>
                        <span className="rounded-full bg-stone-100 px-2 py-0.5 text-stone-600 dark:bg-stone-800 dark:text-stone-300">{f.fit[p.field]}</span>
                        {p.covers.map((c) => <span key={c} className="rounded-full px-2 py-0.5 text-stone-500 ring-1 ring-inset ring-stone-200 dark:ring-stone-700">✓ {t.money.cover[c]}</span>)}
                      </p>
                      <p className="mt-2 flex items-center gap-3 text-xs">
                        <a href={p.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-medium text-brand-700 hover:underline dark:text-brand-300">{f.official} <IconExternal size={13} /></a>
                        <Button size="sm" variant="secondary" onClick={() => onTrack(p)}>+ {f.track}</Button>
                      </p>
                    </li>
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
