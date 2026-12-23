/**
 * Finds institutions and researchers that publish most on a topic recently, using OpenAlex's
 * public API (counts of works, not rankings of quality). Helps find labs and possible supervisors.
 */
import { z } from "zod";
import { ApiError } from "@/lib/api/errors";
import { OPENALEX_BASE, fetchJson, withAuth, type ClientOptions } from "@/lib/api/openalex";

export interface GroupInstitution {
  id: string;
  name: string;
  country: string | null;
  works: number;
  url: string;
}

export interface GroupAuthor {
  id: string;
  name: string;
  institution: string | null;
  country: string | null;
  /** Works on this topic in the period. */
  works: number;
  hIndex: number | null;
  citedBy: number | null;
  url: string;
}

export interface ResearchGroups {
  topic: string;
  /** "search": full-text match on the words; "topics": OpenAlex topic classification (used when search is busy). */
  method: "search" | "topics";
  matchedTopics: string[];
  country: string | null;
  sinceYear: number;
  totalWorks: number;
  institutions: GroupInstitution[];
  authors: GroupAuthor[];
}

export const groupsQuerySchema = z.object({
  topic: z.string().trim().min(2, "Enter at least 2 characters.").max(100, "Topic is too long."),
  country: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{2}$/, "Invalid country code.")
    .optional(),
});

const groupBySchema = z.object({
  meta: z.object({ count: z.number().int().nonnegative() }),
  group_by: z.array(z.object({ key: z.string(), key_display_name: z.string().nullish(), count: z.number().int() })),
});

const institutionsSchema = z.object({
  results: z.array(z.object({ id: z.string(), display_name: z.string(), country_code: z.string().nullish() })),
});

const authorsSchema = z.object({
  results: z.array(
    z.object({
      id: z.string(),
      display_name: z.string(),
      cited_by_count: z.number().int().nullish(),
      summary_stats: z.object({ h_index: z.number().int().nullish() }).nullish(),
      last_known_institutions: z.array(z.object({ display_name: z.string().nullish(), country_code: z.string().nullish() })).nullish(),
    }),
  ),
});

const topicsSchema = z.object({
  results: z.array(z.object({ id: z.string(), display_name: z.string(), subfield: z.object({ display_name: z.string() }).nullish() })),
});

const shortId = (key: string) => key.replace(/^https?:\/\/openalex\.org\//, "");
const isId = (id: string, prefix: "A" | "I") => new RegExp(`^${prefix}\\d+$`).test(id);

function worksUrl(topic: string | null, filters: string[], groupBy: string, opts: ClientOptions): URL {
  const url = new URL(`${OPENALEX_BASE}/works`);
  if (topic) url.searchParams.set("search", topic);
  url.searchParams.set("filter", filters.join(","));
  url.searchParams.set("group_by", groupBy);
  return withAuth(url, opts);
}

function parse<T>(schema: z.ZodType<T>, raw: unknown): T {
  const r = schema.safeParse(raw);
  if (!r.success) throw new ApiError("upstream_error", "The research database returned an unexpected response.");
  return r.data;
}

export async function findResearchGroups(topic: string, country: string | null, opts: ClientOptions = {}, now = new Date()): Promise<ResearchGroups> {
  const sinceYear = now.getUTCFullYear() - 3;
  const filters = [`from_publication_date:${sinceYear}-01-01`, "type:article|preprint"];
  if (country) filters.push(`authorships.institutions.country_code:${country}`);

  const grouped = (search: string | null, f: string[]) =>
    Promise.all([
      fetchJson(worksUrl(search, f, "authorships.institutions.id", opts), opts).then((r) => parse(groupBySchema, r)),
      fetchJson(worksUrl(search, f, "authorships.author.id", opts), opts).then((r) => parse(groupBySchema, r)),
    ]);

  let method: ResearchGroups["method"] = "search";
  let matchedTopics: string[] = [];
  let byInst: z.infer<typeof groupBySchema>;
  let byAuthor: z.infer<typeof groupBySchema>;
  try {
    [byInst, byAuthor] = await grouped(topic, filters);
  } catch (e) {
    if (!(e instanceof ApiError) || e.code !== "rate_limited") throw e;
    // Full-text search is throttled for anonymous use; topic lookups and filters are not.
    const topicsUrl = withAuth(new URL(`${OPENALEX_BASE}/topics`), opts);
    topicsUrl.searchParams.set("search", topic);
    topicsUrl.searchParams.set("per-page", "5");
    topicsUrl.searchParams.set("select", "id,display_name,subfield");
    const found = parse(topicsSchema, await fetchJson(topicsUrl, opts)).results;
    const first = found[0];
    if (!first) throw new ApiError("not_found", "No matching research topic was found. Try other words.");
    const picked = found.filter((x) => x === first || (first.subfield && x.subfield?.display_name === first.subfield.display_name)).slice(0, 3);
    method = "topics";
    matchedTopics = picked.map((x) => x.display_name);
    [byInst, byAuthor] = await grouped(null, [...filters, `topics.id:${picked.map((x) => shortId(x.id)).join("|")}`]);
  }

  const instGroups = byInst.group_by.filter((g) => isId(shortId(g.key), "I")).slice(0, 20);
  const authorGroups = byAuthor.group_by.filter((g) => isId(shortId(g.key), "A")).slice(0, 40);

  const [instDetails, authorDetails] = await Promise.all([
    instGroups.length
      ? fetchJson(withAuth(new URL(`${OPENALEX_BASE}/institutions?filter=openalex:${instGroups.map((g) => shortId(g.key)).join("|")}&per-page=50&select=id,display_name,country_code`), opts), opts).then((r) => parse(institutionsSchema, r))
      : Promise.resolve({ results: [] }),
    authorGroups.length
      ? fetchJson(withAuth(new URL(`${OPENALEX_BASE}/authors?filter=openalex:${authorGroups.map((g) => shortId(g.key)).join("|")}&per-page=50&select=id,display_name,cited_by_count,summary_stats,last_known_institutions`), opts), opts).then((r) => parse(authorsSchema, r))
      : Promise.resolve({ results: [] }),
  ]);

  const instById = new Map(instDetails.results.map((i) => [shortId(i.id), i]));
  const institutions: GroupInstitution[] = instGroups
    .map((g) => {
      const id = shortId(g.key);
      const d = instById.get(id);
      return { id, name: d?.display_name ?? g.key_display_name ?? id, country: d?.country_code?.toUpperCase() ?? null, works: g.count, url: `https://openalex.org/${id}` };
    })
    // A country filter matches works with *any* author there; keep institutions actually in that country.
    .filter((i) => !country || i.country === country)
    .slice(0, 10);

  const authorById = new Map(authorDetails.results.map((a) => [shortId(a.id), a]));
  const authors: GroupAuthor[] = authorGroups
    .map((g) => {
      const id = shortId(g.key);
      const d = authorById.get(id);
      const inst = d?.last_known_institutions?.[0];
      return {
        id,
        name: d?.display_name ?? g.key_display_name ?? id,
        institution: inst?.display_name ?? null,
        country: inst?.country_code?.toUpperCase() ?? null,
        works: g.count,
        hIndex: d?.summary_stats?.h_index ?? null,
        citedBy: d?.cited_by_count ?? null,
        url: `https://openalex.org/${id}`,
      };
    })
    .filter((a) => !country || a.country === country)
    .slice(0, 12);

  return { topic, method, matchedTopics, country, sinceYear, totalWorks: byInst.meta.count, institutions, authors };
}
