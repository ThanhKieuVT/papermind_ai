import { z } from "zod";
import { STORES, dbDelete, dbGetAll, dbPut } from "@/lib/storage/db";
import { BASES, COVERS, DEADLINE_KINDS, FUNDING, PERIODS, PHD_STATUSES, REQ_STATUSES, type PhdOffer } from "@/lib/phd/types";
import { isValidZone } from "@/lib/phd/schedule";

export const PHD_CHANGED_EVENT = "papermind:phd-changed";
export const MAX_NOTES_CHARS = 20_000;

const text = (max: number) => z.string().trim().max(max);

const httpUrl = z
  .string()
  .trim()
  .max(2000)
  .refine((u) => /^https?:\/\//i.test(u), "Links must start with http:// or https://");

export const deadlineSchema = z.object({
  id: z.string().min(1).max(100),
  kind: z.enum(DEADLINE_KINDS),
  label: text(200).default(""),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use the date picker (YYYY-MM-DD)."),
  time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).nullable().default(null),
  timezone: z.string().max(64).refine(isValidZone, "Unknown timezone."),
  done: z.boolean().default(false),
});

const amount = z.number().finite().nonnegative().max(1e12).nullable().default(null);

export const stipendSchema = z
  .object({
    amount,
    amountMax: amount,
    currency: z.string().trim().max(10).default(""),
    period: z.enum(PERIODS).default("month"),
    basis: z.enum(BASES).default("unknown"),
  })
  .refine((s) => s.amountMax === null || (s.amount !== null && s.amountMax >= s.amount), "The upper amount must be at least the lower amount.");

const EMPTY_STIPEND = { amount: null, amountMax: null, currency: "", period: "month" as const, basis: "unknown" as const };

export const offerSchema = z.object({
  id: z.string().min(1).max(100),
  university: text(300).min(1, "University is required."),
  program: text(300).default(""),
  supervisor: text(300).default(""),
  country: text(100).default(""),
  url: httpUrl.nullable().default(null),
  funding: z.enum(FUNDING).default("unknown"),
  stipend: text(200).default(""),
  stipendInfo: stipendSchema.default(EMPTY_STIPEND),
  covers: z.array(z.enum(COVERS)).max(COVERS.length).default([]).transform((c) => [...new Set(c)]),
  durationYears: z.number().positive().max(10).nullable().default(null),
  requirements: z
    .array(z.object({ id: z.string().min(1).max(100), label: text(300).min(1), status: z.enum(REQ_STATUSES).default("unknown") }))
    .max(50)
    .default([]),
  status: z.enum(PHD_STATUSES).default("interested"),
  deadlines: z.array(deadlineSchema).max(50).default([]),
  checklist: z.array(z.object({ id: z.string().min(1).max(100), label: text(200).min(1), done: z.boolean().default(false) })).max(50).default([]),
  notes: text(MAX_NOTES_CHARS).default(""),
  createdAt: z.string(),
  updatedAt: z.string(),
});

function changed() {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(PHD_CHANGED_EVENT));
}

/** Fills fields added in later versions (stipend details, coverage, requirements) on older records. */
export function normalizeOffer(raw: unknown): PhdOffer | null {
  const parsed = offerSchema.safeParse(raw);
  return parsed.success ? parsed.data : null;
}

export async function listOffers(): Promise<PhdOffer[]> {
  const rows = await dbGetAll<unknown>(STORES.phd);
  return rows.map(normalizeOffer).filter((o): o is PhdOffer => o !== null);
}

/** Validates and saves an offer, stamping `updatedAt`. Throws with a readable message when invalid. */
export async function saveOffer(offer: PhdOffer, now = new Date()): Promise<PhdOffer> {
  const parsed = offerSchema.safeParse({ ...offer, updatedAt: now.toISOString() });
  if (!parsed.success) throw new Error(parsed.error.issues[0]?.message ?? "Invalid entry.");
  await dbPut(STORES.phd, parsed.data);
  changed();
  return parsed.data;
}

export async function deleteOffer(id: string): Promise<void> {
  await dbDelete(STORES.phd, id);
  changed();
}

export function offersToJson(offers: PhdOffer[], exportedAt = new Date()): string {
  return JSON.stringify({ format: "papermind-phd", version: 1, exportedAt: exportedAt.toISOString(), offers }, null, 2);
}

/** Imports offers from a JSON export. Existing ids are kept (the imported copy is skipped). */
export async function importOffersJson(json: string): Promise<{ imported: number; skipped: number }> {
  let data: unknown;
  try {
    data = JSON.parse(json);
  } catch {
    throw new Error("The file is not valid JSON.");
  }
  const raw = (data as { format?: unknown; offers?: unknown })?.offers;
  if ((data as { format?: unknown })?.format !== "papermind-phd" || !Array.isArray(raw)) {
    throw new Error("This is not a PaperMind PhD tracker export.");
  }
  const existing = new Set((await listOffers()).map((o) => o.id));
  let imported = 0;
  let skipped = 0;
  for (const item of raw) {
    const parsed = offerSchema.safeParse(item);
    if (!parsed.success || existing.has(parsed.data.id)) {
      skipped++;
      continue;
    }
    await dbPut(STORES.phd, parsed.data);
    existing.add(parsed.data.id);
    imported++;
  }
  changed();
  return { imported, skipped };
}
