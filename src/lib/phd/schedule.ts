import { zoneOffsetMinutes } from "@/lib/venues/normalize";
import { urgencyOf, type Urgency } from "@/lib/venues/schedule";
import { CLOSED_STATUSES, INFO_KINDS, type PhdDeadline, type PhdOffer, type PhdStatus } from "@/lib/phd/types";

/** Zones offered when entering a PhD deadline (AoE plus common IANA zones). */
export const DEADLINE_ZONES = [
  "Asia/Ho_Chi_Minh",
  "AoE",
  "UTC",
  "Europe/London",
  "Europe/Berlin",
  "Europe/Paris",
  "Europe/Amsterdam",
  "Europe/Stockholm",
  "Europe/Zurich",
  "America/New_York",
  "America/Chicago",
  "America/Los_Angeles",
  "America/Toronto",
  "Asia/Singapore",
  "Asia/Hong_Kong",
  "Asia/Shanghai",
  "Asia/Tokyo",
  "Asia/Seoul",
  "Asia/Taipei",
  "Australia/Sydney",
  "Australia/Melbourne",
  "Pacific/Auckland",
] as const;

export function isValidZone(zone: string): boolean {
  if (zone === "AoE") return true;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: zone });
    return true;
  } catch {
    return false;
  }
}

/** UTC instant of a deadline. A missing time means 23:59 on that day in the deadline's timezone. */
export function deadlineAt(d: Pick<PhdDeadline, "date" | "time" | "timezone">): string | null {
  const dm = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d.date);
  const tm = d.time ? /^(\d{2}):(\d{2})$/.exec(d.time) : null;
  if (!dm || (d.time && !tm) || !isValidZone(d.timezone)) return null;
  const [y, mo, day] = [Number(dm[1]), Number(dm[2]), Number(dm[3])];
  const [h, mi] = tm ? [Number(tm[1]), Number(tm[2])] : [23, 59];
  if (mo < 1 || mo > 12 || day < 1 || day > 31 || h > 23 || mi > 59) return null;
  const naive = Date.UTC(y, mo - 1, day, h, mi, 0);
  const check = new Date(naive);
  if (check.getUTCMonth() !== mo - 1 || check.getUTCDate() !== day) return null; // e.g. 31 Feb
  if (d.timezone === "AoE") return new Date(naive + 12 * 3_600_000).toISOString();
  // Two passes handle DST transitions.
  const first = naive - zoneOffsetMinutes(d.timezone, naive) * 60_000;
  return new Date(naive - zoneOffsetMinutes(d.timezone, first) * 60_000).toISOString();
}

export const isClosed = (s: PhdStatus) => CLOSED_STATUSES.includes(s);

export interface TimedDeadline {
  deadline: PhdDeadline;
  at: string;
}

export type PhdGroup = Urgency | "closed";

export interface OfferStatus {
  offer: PhdOffer;
  /** Earliest deadline that is not done and not passed. */
  next: TimedDeadline | null;
  /** All open future deadlines, earliest first. */
  upcoming: TimedDeadline[];
  /** Action deadlines (not informational) that passed without being marked done. */
  overdue: TimedDeadline[];
  group: PhdGroup;
  checklistDone: number;
  checklistTotal: number;
}

export function timedDeadlines(offer: PhdOffer): TimedDeadline[] {
  return offer.deadlines
    .map((deadline) => ({ deadline, at: deadlineAt(deadline) }))
    .filter((x): x is TimedDeadline => x.at !== null)
    .sort((a, b) => a.at.localeCompare(b.at));
}

export function offerStatus(offer: PhdOffer, now: Date): OfferStatus {
  const timed = timedDeadlines(offer);
  const t = now.getTime();
  const closed = isClosed(offer.status);
  const upcoming = closed ? [] : timed.filter((x) => !x.deadline.done && new Date(x.at).getTime() > t);
  const overdue = closed
    ? []
    : timed.filter((x) => !x.deadline.done && !INFO_KINDS.includes(x.deadline.kind) && new Date(x.at).getTime() <= t);
  const next = upcoming[0] ?? null;
  return {
    offer,
    next,
    upcoming,
    overdue,
    group: closed ? "closed" : urgencyOf(next?.at ?? null, now),
    checklistDone: offer.checklist.filter((c) => c.done).length,
    checklistTotal: offer.checklist.length,
  };
}

export const PHD_GROUP_ORDER: PhdGroup[] = ["week", "month", "later", "tba", "closed"];

/** Open offers by next deadline (soonest first), then the rest by last update. */
export function sortStatuses(items: OfferStatus[]): OfferStatus[] {
  return [...items].sort((a, b) => {
    if (a.next && b.next) return a.next.at.localeCompare(b.next.at);
    if (a.next) return -1;
    if (b.next) return 1;
    return b.offer.updatedAt.localeCompare(a.offer.updatedAt);
  });
}

export function groupStatuses(items: OfferStatus[]): Record<PhdGroup, OfferStatus[]> {
  const groups: Record<PhdGroup, OfferStatus[]> = { week: [], month: [], later: [], tba: [], closed: [] };
  for (const s of sortStatuses(items)) groups[s.group].push(s);
  return groups;
}

export function matchesText(offer: PhdOffer, text: string): boolean {
  const q = text.trim().toLowerCase();
  if (!q) return true;
  return [offer.university, offer.program, offer.supervisor, offer.country, offer.notes].some((f) => f.toLowerCase().includes(q));
}

/** Allowance per month (yearly amounts divided by 12). Null when no amount was entered. */
export function monthlyStipend(s: PhdOffer["stipendInfo"]): { min: number; max: number | null } | null {
  if (s.amount === null) return null;
  const k = s.period === "year" ? 1 / 12 : 1;
  return { min: s.amount * k, max: s.amountMax !== null ? s.amountMax * k : null };
}

export function formatMoney(n: number, currency: string, locale: string): string {
  const code = currency.trim().toUpperCase();
  try {
    return new Intl.NumberFormat(locale, { style: "currency", currency: code, maximumFractionDigits: 0 }).format(n);
  } catch {
    return `${new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(n)} ${code}`.trim();
  }
}

export function requirementSummary(offer: PhdOffer): Record<"met" | "partial" | "not_met" | "unknown", number> {
  const out = { met: 0, partial: 0, not_met: 0, unknown: 0 };
  for (const r of offer.requirements) out[r.status]++;
  return out;
}
