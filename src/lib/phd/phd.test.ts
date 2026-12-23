import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import { DB_NAME, closeDb } from "@/lib/storage/db";
import { deadlineAt, formatMoney, groupStatuses, monthlyStipend, offerStatus, requirementSummary } from "@/lib/phd/schedule";
import { extractDeadlineCandidates, extractFunding } from "@/lib/phd/extract";
import { offerEvents } from "@/lib/phd/calendar";
import { PHD_TEXT } from "@/lib/phd/i18n";
import { deleteOffer, importOffersJson, listOffers, offersToJson, saveOffer } from "@/lib/storage/phd";
import { STORES, dbPut } from "@/lib/storage/db";
import type { PhdDeadline, PhdOffer } from "@/lib/phd/types";

const NOW = new Date("2027-01-10T00:00:00Z");

function dl(id: string, p: Partial<PhdDeadline>): PhdDeadline {
  return { id, kind: "application", label: "", date: "2027-01-15", time: null, timezone: "UTC", done: false, ...p };
}
function offer(id: string, p: Partial<PhdOffer> = {}): PhdOffer {
  return {
    id, university: `Uni ${id}`, program: "", supervisor: "", country: "", url: null, funding: "unknown", stipend: "",
    stipendInfo: { amount: null, amountMax: null, currency: "", period: "month", basis: "unknown" }, covers: [], durationYears: null, requirements: [],
    status: "preparing", deadlines: [], checklist: [], notes: "", createdAt: "2027-01-01T00:00:00Z", updatedAt: "2027-01-01T00:00:00Z", ...p,
  };
}

describe("deadlineAt", () => {
  it("uses 23:59 when no time is given and converts AoE", () => {
    expect(deadlineAt({ date: "2027-01-15", time: null, timezone: "UTC" })).toBe("2027-01-15T23:59:00.000Z");
    expect(deadlineAt({ date: "2027-01-15", time: null, timezone: "AoE" })).toBe("2027-01-16T11:59:00.000Z");
  });
  it("respects IANA zones including DST", () => {
    expect(deadlineAt({ date: "2027-01-15", time: "17:00", timezone: "Asia/Ho_Chi_Minh" })).toBe("2027-01-15T10:00:00.000Z");
    expect(deadlineAt({ date: "2027-01-15", time: "12:00", timezone: "Europe/Berlin" })).toBe("2027-01-15T11:00:00.000Z");
    expect(deadlineAt({ date: "2027-07-15", time: "12:00", timezone: "Europe/Berlin" })).toBe("2027-07-15T10:00:00.000Z");
  });
  it("rejects invalid dates, times and zones", () => {
    expect(deadlineAt({ date: "2027-02-31", time: null, timezone: "UTC" })).toBeNull();
    expect(deadlineAt({ date: "2027-01-15", time: "25:00", timezone: "UTC" })).toBeNull();
    expect(deadlineAt({ date: "", time: null, timezone: "UTC" })).toBeNull();
    expect(deadlineAt({ date: "2027-01-15", time: null, timezone: "Mars/Olympus" })).toBeNull();
  });
});

describe("offerStatus", () => {
  it("finds the next open deadline, overdue action items and urgency", () => {
    const o = offer("a", {
      deadlines: [
        dl("past", { kind: "supervisor", date: "2027-01-05" }),
        dl("pastInfo", { kind: "decision", date: "2027-01-06" }),
        dl("doneSoon", { date: "2027-01-11", done: true }),
        dl("soon", { kind: "scholarship", date: "2027-01-14" }),
        dl("later", { date: "2027-03-01" }),
      ],
      checklist: [{ id: "c1", label: "CV", done: true }, { id: "c2", label: "SOP", done: false }],
    });
    const s = offerStatus(o, NOW);
    expect(s.next?.deadline.id).toBe("soon");
    expect(s.upcoming.map((u) => u.deadline.id)).toEqual(["soon", "later"]);
    expect(s.overdue.map((u) => u.deadline.id)).toEqual(["past"]);
    expect(s.group).toBe("week");
    expect([s.checklistDone, s.checklistTotal]).toEqual([1, 2]);
  });
  it("puts closed offers aside and offers without dates in tba", () => {
    const closed = offerStatus(offer("c", { status: "declined", deadlines: [dl("x", { date: "2027-01-12" })] }), NOW);
    expect(closed.group).toBe("closed");
    expect(closed.next).toBeNull();
    expect(closed.overdue).toEqual([]);
    const groups = groupStatuses([closed, offerStatus(offer("n"), NOW), offerStatus(offer("m", { deadlines: [dl("y", { date: "2027-02-01" })] }), NOW)]);
    expect(groups.closed).toHaveLength(1);
    expect(groups.tba).toHaveLength(1);
    expect(groups.month).toHaveLength(1);
  });
  it("builds calendar events only for open upcoming deadlines", () => {
    const s = offerStatus(offer("a", { program: "CS", deadlines: [dl("past", { date: "2027-01-01" }), dl("next", { kind: "reply", date: "2027-01-20" })] }), NOW);
    const events = offerEvents([s], PHD_TEXT.en.kind, PHD_TEXT.en.calendarNote);
    expect(events).toHaveLength(1);
    expect(events[0]!.title).toBe("PhD Uni a · CS: Offer reply deadline");
    expect(events[0]!.at).toBe("2027-01-20T23:59:00.000Z");
  });
});

describe("extractDeadlineCandidates", () => {
  it("finds dates in common formats with kind, time and timezone hints", () => {
    const text = [
      "Fully funded PhD position in Machine Learning.",
      "Please contact the supervisor before 1 December 2026 to discuss your proposal.",
      "Application deadline: 15 January 2027, 23:59 CET.",
      "Scholarship applications (CSC) close on March 3rd, 2027.",
      "Reference letters must arrive by 2027-01-22.",
      "Interviews will take place on 10.02.2027.",
      "Expected start date: 1 September 2027.",
      "Hạn nộp hồ sơ: ngày 20 tháng 1 năm 2027 (giờ Việt Nam).",
    ].join("\n");
    const c = extractDeadlineCandidates(text);
    const by = (date: string) => c.find((x) => x.date === date);
    expect(by("2026-12-01")?.kind).toBe("supervisor");
    expect(by("2027-01-15")).toMatchObject({ kind: "application", time: "23:59", timezone: "Europe/Berlin" });
    expect(by("2027-03-03")?.kind).toBe("scholarship");
    expect(by("2027-01-22")?.kind).toBe("references");
    expect(by("2027-02-10")).toMatchObject({ kind: "interview", ambiguous: true });
    expect(by("2027-09-01")?.kind).toBe("start");
    expect(by("2027-01-20")).toMatchObject({ kind: "application", timezone: "Asia/Ho_Chi_Minh" });
    expect(by("2027-01-15")?.snippet).toContain("Application deadline");
  });
  it("flags ambiguous numeric dates, reads them day-first and ignores invalid ones", () => {
    const c = extractDeadlineCandidates("Apply by 03/04/2027 5pm GMT+1. Not a date: 31/02/2027.");
    expect(c).toHaveLength(1);
    expect(c[0]).toMatchObject({ date: "2027-04-03", ambiguous: true, time: "17:00", timezone: "Etc/GMT-1" });
  });
  it("returns nothing for text without dates", () => {
    expect(extractDeadlineCandidates("We are hiring motivated students.")).toEqual([]);
  });
});

describe("funding and conditions", () => {
  it("finds the allowance, coverage, duration and conditions in an announcement", () => {
    const text = [
      "We offer a fully funded 4-year PhD position.",
      "The gross salary starts at €2,770 per month and rises to €3,539 in the fourth year.",
      "Tuition fees are waived, and you receive health insurance and a travel allowance for conferences.",
      "Requirements: a Master's degree in Computer Science, IELTS 6.5 overall (or TOEFL iBT 90),",
      "GPA of at least 3.2/4.0, strong Python programming skills and two reference letters.",
    ].join("\n");
    const f = extractFunding(text);
    expect(f.stipends[0]).toMatchObject({ amount: 2770, currency: "EUR", period: "month", basis: "gross" });
    expect(f.covers).toEqual(expect.arrayContaining(["tuition", "insurance", "travel"]));
    expect(f.durationYears).toBe(4);
    expect(f.requirements.map((r) => r.label)).toEqual(
      expect.arrayContaining(["IELTS 6.5", "TOEFL 90", "GPA 3.2/4.0", "Master's degree (or equivalent)", "Programming skills", "two reference letters"]),
    );
  });
  it("reads ranges, yearly amounts, codes after the number and Vietnamese text", () => {
    expect(extractFunding("Stipend: SGD 4,000 - 4,500 per month (tax-free)").stipends[0]).toMatchObject({ amount: 4000, amountMax: 4500, currency: "SGD", basis: "net" });
    expect(extractFunding("Annual stipend of 36,000 USD per year").stipends[0]).toMatchObject({ amount: 36000, currency: "USD", period: "year" });
    expect(extractFunding("Học bổng sinh hoạt 15 triệu VND mỗi tháng, miễn học phí").stipends[0]).toMatchObject({ amount: 15_000_000, currency: "VND", period: "month" });
    expect(extractFunding("Học bổng sinh hoạt 15 triệu VND mỗi tháng, miễn học phí").covers).toContain("tuition");
    expect(extractFunding("The building has 120 rooms and was built in 2020.").stipends).toEqual([]);
  });
  it("converts yearly allowances to monthly without changing currency, and summarises conditions", () => {
    expect(monthlyStipend({ amount: 36000, amountMax: 42000, currency: "USD", period: "year", basis: "gross" })).toEqual({ min: 3000, max: 3500 });
    expect(monthlyStipend({ amount: null, amountMax: null, currency: "", period: "month", basis: "unknown" })).toBeNull();
    expect(formatMoney(2770, "EUR", "en-GB")).toBe("€2,770");
    expect(formatMoney(5, "ZZZ1", "en-GB")).toBe("5 ZZZ1");
    const o = offer("r", { requirements: [{ id: "1", label: "IELTS 6.5", status: "met" }, { id: "2", label: "GPA", status: "not_met" }] });
    expect(requirementSummary(o)).toEqual({ met: 1, partial: 0, not_met: 1, unknown: 0 });
  });
});

describe("PhD storage", () => {
  beforeEach(async () => {
    await closeDb();
    await new Promise<void>((resolve) => {
      const req = indexedDB.deleteDatabase(DB_NAME);
      req.onsuccess = req.onerror = req.onblocked = () => resolve();
    });
  });

  it("saves, validates, exports, imports and deletes offers", async () => {
    await saveOffer(offer("a", { deadlines: [dl("d", {})] }));
    await expect(saveOffer(offer("b", { university: "  " }))).rejects.toThrow(/University is required/);
    await expect(saveOffer(offer("b", { url: "javascript:alert(1)" }))).rejects.toThrow(/http/);
    await expect(saveOffer(offer("b", { deadlines: [dl("d", { timezone: "Nope/Zone" })] }))).rejects.toThrow(/timezone/);
    await closeDb();
    const listed = await listOffers();
    expect(listed.map((o) => o.id)).toEqual(["a"]);

    const json = offersToJson([...listed, offer("b")]);
    await expect(importOffersJson("{}")).rejects.toThrow(/not a PaperMind PhD/);
    expect(await importOffersJson(json)).toEqual({ imported: 1, skipped: 1 });
    await expect(saveOffer(offer("b", { stipendInfo: { amount: 3000, amountMax: 2000, currency: "EUR", period: "month", basis: "gross" } }))).rejects.toThrow(/upper amount/);
    await deleteOffer("a");
    expect((await listOffers()).map((o) => o.id)).toEqual(["b"]);
  });

  it("upgrades records saved before funding details existed", async () => {
    const old: Record<string, unknown> = { ...offer("old") };
    for (const k of ["stipendInfo", "covers", "durationYears", "requirements"]) delete old[k];
    await dbPut(STORES.phd, old);
    const [loaded] = await listOffers();
    expect(loaded).toMatchObject({ id: "old", covers: [], requirements: [], durationYears: null, stipendInfo: { amount: null, period: "month" } });
  });
});

describe("topic spelling", () => {
  it("suggests corrections for misspelled topic words and leaves correct ones alone", async () => {
    const { suggestTopic } = await import("@/lib/phd/spell");
    expect(suggestTopic("Computer sciensce")).toBe("Computer science");
    expect(suggestTopic("compter vison")).toBe("computer vision");
    expect(suggestTopic("natual langauge procesing")).toBe("natural language processing");
    expect(suggestTopic("computer vision")).toBeNull();
    expect(suggestTopic("LLM reasoning")).toBeNull();
    expect(suggestTopic("Zebrafish")).toBeNull();
  });
});

describe("scholarship programmes", () => {
  it("matches programmes to the topic and country", async () => {
    const { PROGRAMMES, matchProgrammes, topicField } = await import("@/lib/phd/programmes");
    expect(topicField("Computer sciensce")).toBe("cs");
    expect(topicField("marine biology")).toBe("stem");
    expect(topicField("history of art")).toBe("any");
    const cs = matchProgrammes("Computer science", null);
    expect(cs[0]!.field).toBe("cs");
    expect(cs.map((p) => p.id)).toEqual(expect.arrayContaining(["ellis", "daad", "kaust", "mext"]));
    expect(matchProgrammes("history of art", null).some((p) => p.field === "cs")).toBe(false);
    expect(matchProgrammes("computer vision", "NL").map((p) => p.id)).toEqual(["ellis", "msca"]);
    expect(matchProgrammes("computer vision", "JP").map((p) => p.id)).toEqual(["oist", "mext"]);
    expect(PROGRAMMES.every((p) => p.url.startsWith("https://") && p.note.vi && p.note.en)).toBe(true);
    expect(new Set(PROGRAMMES.map((p) => p.id)).size).toBe(PROGRAMMES.length);
  });

  it("gives every programme sourced, bilingual facts with valid deadlines", async () => {
    const { PROGRAMMES } = await import("@/lib/phd/programmes");
    const { PROGRAMME_INFO, FACT_KINDS } = await import("@/lib/phd/programmeInfo");
    const { deadlineAt } = await import("@/lib/phd/schedule");
    const ids = new Set(PROGRAMMES.map((p) => p.id));
    expect(Object.keys(PROGRAMME_INFO).every((id) => ids.has(id))).toBe(true);
    for (const p of PROGRAMMES) {
      const info = PROGRAMME_INFO[p.id];
      expect(info?.facts.length, p.id).toBeGreaterThan(0);
      for (const fact of info!.facts) {
        expect(FACT_KINDS).toContain(fact.kind);
        expect(fact.source.startsWith("https://"), p.id).toBe(true);
        expect(fact.text.en.length > 10 && fact.text.vi.length > 10, p.id).toBe(true);
      }
      for (const d of info!.deadlines ?? []) expect(deadlineAt(d), `${p.id} ${d.date}`).not.toBeNull();
      if (info!.stipend) {
        expect(info!.stipend.amount).toBeGreaterThan(0);
        expect(info!.stipendSource?.source.startsWith("https://"), p.id).toBe(true);
      }
      expect(info!.window.en && info!.window.vi, p.id).toBeTruthy();
      expect(info!.hosts.length > 0 || Boolean(info!.hostsNote), `${p.id} has a place`).toBe(true);
      for (const r of info!.requirements ?? []) expect(r.en && r.vi, p.id).toBeTruthy();
      if (info!.ranking) expect(info!.ranking.source.startsWith("https://")).toBe(true);
    }
    expect(PROGRAMME_INFO.kaust!.deadlines![0]!.date).toBe("2027-01-03");
    expect(PROGRAMME_INFO.ista!.deadlines![0]).toMatchObject({ date: "2027-01-08", time: "15:00" });
  });
});
