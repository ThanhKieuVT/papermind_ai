/** PhD applications and offers tracked by the user. Everything is entered by the user; nothing is fetched. */

export const PHD_STATUSES = [
  "interested",
  "contacting",
  "preparing",
  "submitted",
  "interview",
  "offer",
  "accepted",
  "declined",
  "rejected",
  "withdrawn",
] as const;
export type PhdStatus = (typeof PHD_STATUSES)[number];

/** Statuses after which no further deadlines matter. */
export const CLOSED_STATUSES: readonly PhdStatus[] = ["accepted", "declined", "rejected", "withdrawn"];

export const DEADLINE_KINDS = [
  "supervisor",
  "application",
  "scholarship",
  "references",
  "interview",
  "reply",
  "decision",
  "start",
  "other",
] as const;
export type DeadlineKind = (typeof DEADLINE_KINDS)[number];

/** Kinds that are informational dates rather than something the applicant must do by then. */
export const INFO_KINDS: readonly DeadlineKind[] = ["decision", "start", "interview"];

export const FUNDING = ["full", "partial", "none", "unknown"] as const;
export type Funding = (typeof FUNDING)[number];

export const PERIODS = ["month", "year"] as const;
export type Period = (typeof PERIODS)[number];
export const BASES = ["gross", "net", "unknown"] as const;
export type Basis = (typeof BASES)[number];

/** What the funding package pays for besides the living allowance. */
export const COVERS = ["tuition", "insurance", "housing", "travel", "conference", "relocation", "visa", "family"] as const;
export type Cover = (typeof COVERS)[number];

/** Living allowance exactly as announced; amounts are never converted between currencies. */
export interface Stipend {
  amount: number | null;
  /** Upper end when the announcement gives a range. */
  amountMax: number | null;
  /** ISO 4217 code as entered, e.g. "EUR". */
  currency: string;
  period: Period;
  basis: Basis;
}

export const REQ_STATUSES = ["met", "partial", "not_met", "unknown"] as const;
export type ReqStatus = (typeof REQ_STATUSES)[number];

/** An application condition and the applicant's own assessment of it. */
export interface Requirement {
  id: string;
  label: string;
  status: ReqStatus;
}

/** "AoE" or an IANA timezone name. */
export type DeadlineZone = string;

export interface PhdDeadline {
  id: string;
  kind: DeadlineKind;
  /** Optional free text, e.g. "CSC scholarship round 1". */
  label: string;
  /** Wall-clock date in `timezone`, YYYY-MM-DD. */
  date: string;
  /** Wall-clock time HH:MM; null means the end of that day (23:59). */
  time: string | null;
  timezone: DeadlineZone;
  done: boolean;
}

export interface ChecklistItem {
  id: string;
  label: string;
  done: boolean;
}

export interface PhdOffer {
  id: string;
  university: string;
  /** Programme, department or lab. */
  program: string;
  supervisor: string;
  country: string;
  url: string | null;
  funding: Funding;
  /** Free-text note about funding, e.g. "plus €1,000/year travel budget". */
  stipend: string;
  stipendInfo: Stipend;
  covers: Cover[];
  /** Funded duration in years, if stated. */
  durationYears: number | null;
  requirements: Requirement[];
  status: PhdStatus;
  deadlines: PhdDeadline[];
  checklist: ChecklistItem[];
  notes: string;
  createdAt: string;
  updatedAt: string;
}
