/**
 * Finds candidate deadline dates in a pasted PhD position announcement.
 * Results are suggestions only: the user picks which ones to keep, and nothing is added automatically.
 */
import type { Basis, Cover, DeadlineKind, Period } from "@/lib/phd/types";

export interface DateCandidate {
  date: string;
  time: string | null;
  timezone: string | null;
  kind: DeadlineKind;
  /** The surrounding text, so the user can check the date in context. */
  snippet: string;
  /** True when a numeric date like 03/04/2027 could also be read month-first. */
  ambiguous: boolean;
}

const MONTHS: Record<string, number> = {
  jan: 1, january: 1, feb: 2, february: 2, mar: 3, march: 3, apr: 4, april: 4, may: 5, jun: 6, june: 6,
  jul: 7, july: 7, aug: 8, august: 8, sep: 9, sept: 9, september: 9, oct: 10, october: 10,
  nov: 11, november: 11, dec: 12, december: 12,
};
const MONTH_RE = "(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\\.?";
const DAY_RE = "(\\d{1,2})(?:st|nd|rd|th)?";

const ZONE_ALIASES: Record<string, string> = {
  aoe: "AoE",
  utc: "UTC",
  gmt: "UTC",
  cet: "Europe/Berlin",
  cest: "Europe/Berlin",
  bst: "Europe/London",
  uk: "Europe/London",
  et: "America/New_York",
  est: "America/New_York",
  edt: "America/New_York",
  pt: "America/Los_Angeles",
  pst: "America/Los_Angeles",
  pdt: "America/Los_Angeles",
  sgt: "Asia/Singapore",
  hkt: "Asia/Hong_Kong",
  jst: "Asia/Tokyo",
  kst: "Asia/Seoul",
  aest: "Australia/Sydney",
  aedt: "Australia/Sydney",
  ict: "Asia/Ho_Chi_Minh",
};

const KIND_HINTS: [DeadlineKind, RegExp][] = [
  ["reply", /\b(accept(ance)? (of )?(the )?offer|reply|respond|response) (by|deadline|before)|offer (expires|valid until)|trả lời|xác nhận nhận/i],
  ["supervisor", /\b(contact|e-?mail|reach out to)\b.{0,40}\b(supervisor|professor|pi)\b|\bsupervisor\b.{0,30}\b(contact|before)\b|liên hệ (giáo sư|thầy|cô|người hướng dẫn)/i],
  ["scholarship", /\b(scholarship|fellowship|funding|bursary|studentship|grant|csc|daad|mext|erasmus|marie)\b|học bổng/i],
  ["references", /\b(reference|recommendation|referee)s?\b|thư giới thiệu/i],
  ["interview", /\binterview(s)?\b|phỏng vấn/i],
  ["start", /\b(start(ing)? date|start(s)? (on|in)|commence(ment)?|begin(s|ning)?)\b|nhập học|bắt đầu/i],
  ["decision", /\b(notif(y|ication|ied)|outcome|decision|results?)\b|thông báo kết quả/i],
  ["application", /\b(deadline|closing date|close[sd]?|apply|applications?|submit|due)\b|hạn (chót|nộp)|nộp hồ sơ/i],
];

const pad = (n: number) => String(n).padStart(2, "0");

function validDate(y: number, m: number, d: number): string | null {
  if (y < 2000 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return null;
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCMonth() !== m - 1) return null;
  return `${y}-${pad(m)}-${pad(d)}`;
}

/** Time and timezone written shortly after the date, e.g. "23:59 CET", "5 pm (UK time)", "noon AoE". */
function findTime(after: string): { time: string | null; timezone: string | null } {
  const win = after.slice(0, 50);
  let time: string | null = null;
  const hm = /\b(\d{1,2})[:.h](\d{2})\s*(am|pm)?\b/i.exec(win) ?? null;
  const ampm = /\b(\d{1,2})\s*(am|pm|a\.m\.|p\.m\.)/i.exec(win);
  if (/\bnoon\b|12\s*(?:pm|p\.m\.)/i.test(win)) time = "12:00";
  else if (/\bmidnight\b/i.test(win)) time = "23:59";
  else if (hm) {
    let h = Number(hm[1]);
    const suffix = hm[3]?.toLowerCase();
    if (suffix === "pm" && h < 12) h += 12;
    if (suffix === "am" && h === 12) h = 0;
    if (h <= 23 && Number(hm[2]) <= 59) time = `${pad(h)}:${hm[2]}`;
  } else if (ampm) {
    let h = Number(ampm[1]);
    const pm = ampm[2]!.toLowerCase().startsWith("p");
    if (pm && h < 12) h += 12;
    if (!pm && h === 12) h = 0;
    if (h <= 23) time = `${pad(h)}:00`;
  }
  let timezone: string | null = null;
  const off = /\b(?:UTC|GMT)\s*([+-−])\s*(\d{1,2})(?::?00)?\b/i.exec(win);
  if (off) {
    const n = Number(off[2]);
    // IANA Etc/GMT zones have inverted signs.
    if (n <= 14) timezone = n === 0 ? "UTC" : `Etc/GMT${off[1] === "+" ? "-" : "+"}${n}`;
  } else {
    const word = /\b(aoe|utc|gmt|cest|cet|bst|uk time|et|est|edt|pt|pst|pdt|sgt|hkt|jst|kst|aest|aedt|ict)\b/i.exec(win);
    if (word) timezone = ZONE_ALIASES[word[1]!.toLowerCase().replace(" time", "")] ?? null;
    if (/anywhere on earth/i.test(win)) timezone = "AoE";
    if (/giờ việt nam|vietnam time/i.test(win)) timezone = "Asia/Ho_Chi_Minh";
  }
  return { time, timezone };
}

function guessKind(context: string): DeadlineKind {
  for (const [kind, re] of KIND_HINTS) if (re.test(context)) return kind;
  return "other";
}

function snippetAround(text: string, start: number, end: number): string {
  const lineStart = text.lastIndexOf("\n", start) + 1;
  const nl = text.indexOf("\n", end);
  const lineEnd = nl === -1 ? text.length : nl;
  const from = Math.max(lineStart, start - 90);
  const to = Math.min(lineEnd, end + 60);
  return `${from > lineStart ? "…" : ""}${text.slice(from, to).replace(/\s+/g, " ").trim()}${to < lineEnd ? "…" : ""}`;
}

export function extractDeadlineCandidates(text: string): DateCandidate[] {
  const src = text.slice(0, 100_000);
  const found: { index: number; end: number; date: string; ambiguous: boolean }[] = [];
  const add = (index: number, end: number, date: string | null, ambiguous = false) => {
    if (date && !found.some((f) => index < f.end && end > f.index)) found.push({ index, end, date, ambiguous });
  };
  const scan = (re: RegExp, toDate: (m: RegExpExecArray) => [string | null, boolean?]) => {
    for (const m of src.matchAll(new RegExp(re.source, "gi"))) {
      const [date, ambiguous] = toDate(m as RegExpExecArray);
      add(m.index ?? 0, (m.index ?? 0) + m[0].length, date, ambiguous ?? false);
    }
  };
  // 2027-01-15
  scan(/\b(\d{4})-(\d{1,2})-(\d{1,2})\b/, (m) => [validDate(+m[1]!, +m[2]!, +m[3]!)]);
  // ngày 15 tháng 1 năm 2027 / 15 tháng 1, 2027
  scan(/(?:ngày\s*)?(\d{1,2})\s*tháng\s*(\d{1,2})\s*(?:năm|,)?\s*(\d{4})/, (m) => [validDate(+m[3]!, +m[2]!, +m[1]!)]);
  // 15 January 2027, 15th Jan. 2027, Friday 15 January, 2027
  scan(new RegExp(`\\b${DAY_RE}(?:\\s+of)?\\s+${MONTH_RE},?\\s+(\\d{4})\\b`), (m) => [validDate(+m[3]!, MONTHS[m[2]!.toLowerCase()]!, +m[1]!)]);
  // January 15, 2027 / Jan 15th 2027
  scan(new RegExp(`\\b${MONTH_RE}\\s+${DAY_RE},?\\s+(\\d{4})\\b`), (m) => [validDate(+m[3]!, MONTHS[m[1]!.toLowerCase()]!, +m[2]!)]);
  // 15/01/2027, 15.01.2027 (read day-first, as in Europe and Vietnam)
  scan(/\b(\d{1,2})[/.](\d{1,2})[/.](\d{4})\b/, (m) => {
    const a = +m[1]!;
    const b = +m[2]!;
    const dayFirst = validDate(+m[3]!, b, a);
    return [dayFirst ?? validDate(+m[3]!, a, b), a <= 12 && b <= 12 && a !== b];
  });

  const out: DateCandidate[] = [];
  for (const f of found.sort((a, b) => a.index - b.index)) {
    const lineStart = src.lastIndexOf("\n", f.index) + 1;
    const before = src.slice(Math.max(lineStart, f.index - 120), f.index);
    const { time, timezone } = findTime(src.slice(f.end));
    const snippet = snippetAround(src, f.index, f.end);
    const candidate: DateCandidate = { date: f.date, time, timezone, kind: guessKind(before), snippet, ambiguous: f.ambiguous };
    if (candidate.kind === "other") candidate.kind = guessKind(snippet);
    if (!out.some((o) => o.date === candidate.date && o.kind === candidate.kind)) out.push(candidate);
  }
  return out;
}

// ---------------------------------------------------------------------------
// Funding and application conditions

export interface StipendCandidate {
  amount: number;
  amountMax: number | null;
  currency: string;
  period: Period;
  basis: Basis;
  snippet: string;
}

export interface RequirementCandidate {
  label: string;
  snippet: string;
}

export interface FundingCandidates {
  stipends: StipendCandidate[];
  covers: Cover[];
  durationYears: number | null;
  requirements: RequirementCandidate[];
}

const CURRENCY_TOKENS: [RegExp, string][] = [
  [/^(?:us\$|usd)$/i, "USD"],
  [/^(?:s\$|sgd)$/i, "SGD"],
  [/^(?:a\$|aud)$/i, "AUD"],
  [/^(?:c\$|cad)$/i, "CAD"],
  [/^(?:hk\$|hkd)$/i, "HKD"],
  [/^(?:nz\$|nzd)$/i, "NZD"],
  [/^(?:€|eur|euros?)$/i, "EUR"],
  [/^(?:£|gbp)$/i, "GBP"],
  [/^chf$/i, "CHF"],
  [/^(?:sek)$/i, "SEK"],
  [/^(?:dkk)$/i, "DKK"],
  [/^(?:nok)$/i, "NOK"],
  [/^(?:jpy|yen|円)$/i, "JPY"],
  [/^(?:cny|rmb|yuan|元)$/i, "CNY"],
  [/^(?:krw|₩|won)$/i, "KRW"],
  [/^(?:vnd|đ|₫|đồng|dong)$/i, "VND"],
  [/^\$$/, "USD"],
];
const CUR = "(us\\$|s\\$|a\\$|c\\$|hk\\$|nz\\$|€|£|₩|₫|\\$|usd|sgd|aud|cad|hkd|nzd|eur|gbp|chf|sek|dkk|nok|jpy|cny|rmb|krw|vnd)";
const CUR_AFTER = "(eur|euros?|usd|sgd|aud|cad|hkd|nzd|gbp|chf|sek|dkk|nok|jpy|yen|cny|rmb|yuan|krw|won|vnd|đồng|đ|₫|€|円|元)";
const NUM = "(\\d{1,3}(?:[.,\\s]\\d{3})+|\\d+(?:[.,]\\d{1,2})?)\\s*(k|triệu|tr)?";

function currencyCode(token: string): string | null {
  for (const [re, code] of CURRENCY_TOKENS) if (re.test(token.trim())) return code;
  return null;
}

function parseAmount(num: string, mult: string | undefined): number | null {
  let n: number;
  const t = num.replace(/\s/g, "");
  if (/^\d{1,3}([.,]\d{3})+$/.test(t)) n = Number(t.replace(/[.,]/g, ""));
  else n = Number(t.replace(",", "."));
  if (!Number.isFinite(n)) return null;
  const m = mult?.toLowerCase();
  if (m === "k") n *= 1000;
  if (m === "triệu" || m === "tr") n *= 1_000_000;
  return n;
}

function periodOf(after: string, before: string): Period | null {
  const a = after.slice(0, 45);
  if (/(per|a|\/)\s*(month|mo\b)|monthly|\/\s*tháng|mỗi tháng|một tháng|\btháng\b/i.test(a)) return "month";
  if (/(per|a|\/)\s*(year|annum|yr)|p\.?\s?a\.?\b|annual(ly)?|yearly|\/\s*năm|mỗi năm|một năm/i.test(a)) return "year";
  if (/monthly|per month|mỗi tháng/i.test(before.slice(-40))) return "month";
  if (/annual|yearly|per year|mỗi năm/i.test(before.slice(-40))) return "year";
  return null;
}

function basisOf(context: string): Basis {
  if (/\b(net|after tax(es)?|tax[- ]free|tax[- ]exempt)\b|sau thuế|miễn thuế/i.test(context)) return "net";
  if (/\b(gross|before tax(es)?|pre-tax)\b|trước thuế/i.test(context)) return "gross";
  return "unknown";
}

const FUNDING_WORDS = /stipend|salary|allowance|scholarship|fellowship|studentship|bursary|funding|living|paid|remuneration|lương|học bổng|sinh hoạt|trợ cấp/i;

export function extractStipends(text: string): StipendCandidate[] {
  const src = text.slice(0, 100_000);
  const out: StipendCandidate[] = [];
  const before = new RegExp(`${CUR}\\s?${NUM}(?:\\s*(?:-|–|—|to|đến)\\s*${CUR}?\\s?${NUM})?`, "gi");
  const after = new RegExp(`${NUM}(?:\\s*(?:-|–|—|to|đến)\\s*${NUM})?\\s?${CUR_AFTER}(?![a-z])`, "gi");
  const push = (m: RegExpMatchArray, currency: string | null, n1: string, k1: string | undefined, n2?: string, k2?: string) => {
    const index = m.index ?? 0;
    const end = index + m[0].length;
    const lo = parseAmount(n1, k1);
    const hi = n2 ? parseAmount(n2, k2 ?? k1) : null;
    if (!currency || lo === null || lo <= 0) return;
    const lineStart = src.lastIndexOf("\n", index) + 1;
    const ctxBefore = src.slice(Math.max(lineStart, index - 100), index);
    const ctxAfter = src.slice(end, end + 60);
    const period = periodOf(ctxAfter, ctxBefore);
    if (!period && !FUNDING_WORDS.test(ctxBefore + ctxAfter)) return;
    out.push({
      amount: lo,
      amountMax: hi !== null && hi > lo ? hi : null,
      currency,
      period: period ?? "month",
      basis: basisOf(ctxBefore + m[0] + ctxAfter),
      snippet: snippetAround(src, index, end),
    });
  };
  const seen = new Set<string>();
  for (const m of src.matchAll(before)) {
    seen.add(`${m.index}`);
    push(m, currencyCode(m[1]!), m[2]!, m[3], m[5], m[6]);
  }
  for (const m of src.matchAll(after)) {
    if ([...seen].some((i) => Math.abs(Number(i) - (m.index ?? 0)) <= 3)) continue;
    push(m, currencyCode(m[5]!), m[1]!, m[2], m[3], m[4]);
  }
  const unique: StipendCandidate[] = [];
  for (const c of out) if (!unique.some((u) => u.amount === c.amount && u.currency === c.currency && u.period === c.period)) unique.push(c);
  return unique;
}

const COVER_HINTS: [Cover, RegExp][] = [
  ["tuition", /tuition|fee waiver|fees? (are |is )?(covered|waived)|no (tuition|fees)|miễn học phí|học phí/i],
  ["insurance", /health insurance|medical insurance|insurance|bảo hiểm/i],
  ["housing", /housing|accommodation|dormitory|ký túc|nhà ở|chỗ ở/i],
  ["travel", /travel (allowance|grant|costs?)|flight|airfare|round[- ]trip|vé máy bay/i],
  ["conference", /conference (travel|budget|attendance)|research (budget|allowance)|hội nghị/i],
  ["relocation", /relocation|moving (costs?|allowance)|settling[- ]in/i],
  ["visa", /visa (costs?|fees?|support)|residence permit|thị thực/i],
  ["family", /family allowance|dependents?|child(ren)? allowance|gia đình/i],
];

export function extractCovers(text: string): Cover[] {
  return COVER_HINTS.filter(([, re]) => re.test(text)).map(([c]) => c);
}

const WORD_NUM: Record<string, number> = { two: 2, three: 3, four: 4, five: 5, hai: 2, ba: 3, bốn: 4, năm: 5 };

export function extractDuration(text: string): number | null {
  const m = /\b(\d(?:[.,]5)?|two|three|four|five)[- ]?(?:\s)?(?:years?|year[- ]long)\b|(?:thời hạn|trong)\s*(\d|hai|ba|bốn)\s*năm/i.exec(text);
  if (!m) return null;
  const raw = (m[1] ?? m[2] ?? "").toLowerCase();
  const n = WORD_NUM[raw] ?? Number(raw.replace(",", "."));
  return Number.isFinite(n) && n > 0 && n <= 8 ? n : null;
}

const REQUIREMENT_HINTS: [RegExp, (m: RegExpExecArray) => string][] = [
  [/\bIELTS\b[^\d\n]{0,30}(\d(?:[.,]\d)?)/i, (m) => `IELTS ${m[1]!.replace(",", ".")}`],
  [/\bTOEFL\b(?:\s*iBT)?[^\d\n]{0,30}(\d{2,3})/i, (m) => `TOEFL ${m[1]}`],
  [/\b(?:GPA|grade point average|điểm trung bình)\b[^\d\n]{0,30}(\d(?:[.,]\d{1,2})?\s*(?:\/|out of|trên)\s*\d{1,3}(?:[.,]\d)?)/i, (m) => `GPA ${m[1]!.replace(/\s+/g, "")}`],
  [/\b(?:GPA|grade point average)\b[^\d\n]{0,30}(\d(?:[.,]\d{1,2})?)/i, (m) => `GPA ${m[1]}`],
  [/\b(master'?s|msc|m\.sc\.?|mphil|meng|research master)\b(?: degree)?|thạc sĩ/i, () => "Master's degree (or equivalent)"],
  [/\b(bachelor'?s|bsc|b\.sc\.?|undergraduate) degree\b|cử nhân|kỹ sư/i, () => "Bachelor's degree"],
  [/\b(first[- ]author(ed)? )?(publications?|peer[- ]reviewed papers?|published papers?)\b|bài báo/i, () => "Publications"],
  [/\b(english (language )?(proficiency|requirements?|skills)|fluent (in )?english|proficiency in english)\b|tiếng anh/i, () => "English proficiency"],
  [/\b(programming|python|pytorch|c\+\+|matlab|coding)\b/i, () => "Programming skills"],
  [/\b(research proposal|project proposal)\b|đề cương nghiên cứu/i, () => "Research proposal"],
  [/\b(two|three|2|3)\s+(reference|recommendation) letters?\b|\b(two|three|2|3)\s+referees\b/i, (m) => `${m[1]} reference letters`],
  [/\b(GRE)\b/, () => "GRE"],
  [/\b(under|below|not (be )?older than|younger than) (\d{2})( years)?\b|dưới (\d{2}) tuổi/i, (m) => `Age limit (${m[4] ?? m[6]})`],
  [/\b(EU|EEA|domestic|home) (citizens?|students?|nationals?)( only)?\b|\bnationality\b|\bcitizenship\b|quốc tịch/i, () => "Nationality / residency eligibility"],
  [/\b(work(ing)? experience|industry experience)\b|kinh nghiệm/i, () => "Work experience"],
];

export function extractRequirements(text: string): RequirementCandidate[] {
  const src = text.slice(0, 100_000);
  const out: RequirementCandidate[] = [];
  for (const [re, label] of REQUIREMENT_HINTS) {
    const m = re.exec(src);
    if (!m) continue;
    const l = label(m);
    if (out.some((o) => o.label === l || (l.startsWith("GPA") && o.label.startsWith("GPA")))) continue;
    out.push({ label: l, snippet: snippetAround(src, m.index, m.index + m[0].length) });
  }
  return out;
}

export function extractFunding(text: string): FundingCandidates {
  return { stipends: extractStipends(text), covers: extractCovers(text), durationYears: extractDuration(text), requirements: extractRequirements(text) };
}
