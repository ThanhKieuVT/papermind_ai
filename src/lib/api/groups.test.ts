import { describe, expect, it } from "vitest";
import { findResearchGroups, groupsQuerySchema } from "@/lib/api/groups";
import { portalLinks } from "@/lib/phd/portals";

const NOW = new Date("2026-12-23T00:00:00Z");

function fakeFetch(calls: string[]): typeof fetch {
  return (async (input: RequestInfo | URL) => {
    const url = new URL(String(input));
    calls.push(url.toString());
    const json = (body: unknown) => new Response(JSON.stringify(body), { status: 200 });
    if (url.pathname === "/works" && url.searchParams.get("group_by") === "authorships.institutions.id") {
      return json({ meta: { count: 1234 }, group_by: [
        { key: "https://openalex.org/I1", key_display_name: "Uni Amsterdam", count: 90 },
        { key: "https://openalex.org/I2", key_display_name: "Abroad Uni", count: 50 },
        { key: "unknown", key_display_name: "Unknown", count: 40 },
      ] });
    }
    if (url.pathname === "/works") {
      return json({ meta: { count: 1234 }, group_by: [
        { key: "https://openalex.org/A1", key_display_name: "Alice", count: 30 },
        { key: "https://openalex.org/A2", key_display_name: "Bob", count: 20 },
      ] });
    }
    if (url.pathname === "/institutions") {
      return json({ results: [{ id: "https://openalex.org/I1", display_name: "University of Amsterdam", country_code: "NL" }, { id: "https://openalex.org/I2", display_name: "Abroad Uni", country_code: "US" }] });
    }
    if (url.pathname === "/authors") {
      return json({ results: [
        { id: "https://openalex.org/A1", display_name: "Alice A.", cited_by_count: 5000, summary_stats: { h_index: 30 }, last_known_institutions: [{ display_name: "University of Amsterdam", country_code: "NL" }] },
        { id: "https://openalex.org/A2", display_name: "Bob B.", cited_by_count: 100, summary_stats: { h_index: 5 }, last_known_institutions: [{ display_name: "MIT", country_code: "US" }] },
      ] });
    }
    return new Response("{}", { status: 404 });
  }) as typeof fetch;
}

function throttledFetch(calls: string[]): typeof fetch {
  const base = fakeFetch(calls);
  return (async (input: RequestInfo | URL) => {
    const url = new URL(String(input));
    if (url.pathname === "/works" && url.searchParams.has("search")) {
      calls.push(url.toString());
      return new Response(JSON.stringify({ error: "Rate limit exceeded" }), { status: 429 });
    }
    if (url.pathname === "/topics") {
      calls.push(url.toString());
      return new Response(JSON.stringify({ results: [
        { id: "https://openalex.org/T10036", display_name: "Advanced Neural Network Applications", subfield: { display_name: "Computer Vision and Pattern Recognition" } },
        { id: "https://openalex.org/T12006", display_name: "Ergonomics", subfield: { display_name: "Human Factors" } },
        { id: "https://openalex.org/T12549", display_name: "Image and Object Detection Techniques", subfield: { display_name: "Computer Vision and Pattern Recognition" } },
      ] }), { status: 200 });
    }
    return base(input);
  }) as typeof fetch;
}

describe("research groups", () => {
  it("falls back to OpenAlex topics when full-text search is rate limited", async () => {
    const calls: string[] = [];
    const r = await findResearchGroups("computer vision", null, { fetchImpl: throttledFetch(calls) }, NOW);
    expect(r.method).toBe("topics");
    expect(r.matchedTopics).toEqual(["Advanced Neural Network Applications", "Image and Object Detection Techniques"]);
    const retried = calls.map((c) => new URL(c)).find((u) => u.pathname === "/works" && !u.searchParams.has("search"))!;
    expect(retried.searchParams.get("filter")).toContain("topics.id:T10036|T12549");
    expect(r.authors.map((a) => a.name)).toEqual(["Alice A.", "Bob B."]);
  });

  it("groups recent works by institution and author, keeps only the chosen country", async () => {
    const calls: string[] = [];
    const r = await findResearchGroups("computer vision", "NL", { fetchImpl: fakeFetch(calls), mailto: "x@example.org" }, NOW);
    expect(r.sinceYear).toBe(2023);
    expect(r.method).toBe("search");
    expect(r.totalWorks).toBe(1234);
    expect(r.institutions).toEqual([{ id: "I1", name: "University of Amsterdam", country: "NL", works: 90, url: "https://openalex.org/I1" }]);
    expect(r.authors.map((a) => [a.name, a.institution, a.works, a.hIndex])).toEqual([["Alice A.", "University of Amsterdam", 30, 30]]);
    const works = new URL(calls[0]!);
    expect(works.searchParams.get("search")).toBe("computer vision");
    expect(works.searchParams.get("filter")).toContain("from_publication_date:2023-01-01");
    expect(works.searchParams.get("filter")).toContain("authorships.institutions.country_code:NL");
    expect(works.searchParams.get("mailto")).toBe("x@example.org");
    expect(calls.some((c) => c.includes("/institutions") && c.includes("I1%7CI2"))).toBe(true);
  });

  it("validates the query", () => {
    expect(groupsQuerySchema.safeParse({ topic: "x" }).success).toBe(false);
    expect(groupsQuerySchema.safeParse({ topic: "computer vision", country: "nl" }).data?.country).toBe("NL");
    expect(groupsQuerySchema.safeParse({ topic: "cv", country: "NLD" }).success).toBe(false);
  });
});

describe("portal links", () => {
  it("builds search links with the topic and country, all https", () => {
    const links = portalLinks("computer vision", "Netherlands");
    expect(links.map((l) => l.name)).toContain("EURAXESS");
    expect(links.every((l) => l.url.startsWith("https://"))).toBe(true);
    expect(links.find((l) => l.name === "FindAPhD")!.url).toBe("https://www.findaphd.com/phds/?Keywords=computer+vision+Netherlands");
    expect(decodeURIComponent(links.find((l) => l.name === "Google")!.url)).toContain('PhD position "computer vision" Netherlands');
    expect(links.find((l) => l.name === "AcademicTransfer")!.url).toBe("https://www.academictransfer.com/en/jobs/?q=PhD%20computer%20vision");
    expect(portalLinks("computer vision", "Netherlands", "NL")[0]!.name).toBe("AcademicTransfer");
    expect(portalLinks("computer vision", null)[2]!.name).toBe("AcademicTransfer");
  });
});
