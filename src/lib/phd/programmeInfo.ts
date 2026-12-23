/**
 * Facts about each curated scholarship, read on 23 December 2026. Every fact names the page it
 * came from. `official: false` marks a fact taken from a university notice or a secondary site
 * because the official page could not be read; the UI labels those "to confirm".
 * Nothing here is guessed: when no page stated a figure, the fact is simply absent.
 */
import type { DeadlineKind, Period } from "@/lib/phd/types";

export const INFO_CHECKED = "2026-12-23";

export const FACT_KINDS = ["status", "deadline", "money", "duration", "eligibility", "documents"] as const;
export type FactKind = (typeof FACT_KINDS)[number];

export interface Fact {
  kind: FactKind;
  text: { en: string; vi: string };
  source: string;
  official: boolean;
}

/** A dated deadline that "Track" copies into the tracker. */
export interface KnownDeadline {
  kind: DeadlineKind;
  date: string;
  time: string | null;
  timezone: string;
  label: string;
}

export interface KnownStipend {
  amount: number;
  amountMax: number | null;
  currency: string;
  period: Period;
  basis: "gross" | "net" | "unknown";
}

export type Bi = { en: string; vi: string };

export interface ProgrammeInfo {
  /** One-line round status shown up front when no deadline is still open. */
  window: Bi;
  /** University ranking, with its source; absent for schemes that fund many universities. */
  ranking?: { text: Bi; source: string; official: boolean };
  facts: Fact[];
  deadlines?: KnownDeadline[];
  stipend?: KnownStipend;
  /** Where the stipend figure comes from, and what to keep in mind about it. */
  stipendSource?: { source: string; official: boolean; note?: Bi };
  /** Where the PhD is done: named host institutions with their city, or a description for schemes. */
  hosts: { name: string; place: Bi }[];
  hostsNote?: Bi;
  /** How pay is set when the official page gives no figure. */
  payText?: Bi;
  durationYears?: number;
  requirements?: Bi[];
}

const b = (en: string, vi: string): Bi => ({ en, vi });
const f = (kind: FactKind, en: string, vi: string, source: string, official = true): Fact => ({ kind, text: { en, vi }, source, official });

export const PROGRAMME_INFO: Record<string, ProgrammeInfo> = {
  ellis: {
    hosts: [],
    hostsNote: b("ELLIS units at universities and institutes across Europe; the list of advisors recruiting this year is on the application portal.", "Các ELLIS unit tại trường, viện khắp châu Âu; danh sách giáo sư tuyển năm nay có trên cổng nộp hồ sơ."),
    payText: b("Set by the host university's contract", "Theo hợp đồng của trường nhận bạn"),
    window: b("Closed · next call usually opens in October", "Đã đóng · đợt sau thường mở tháng 10"),
    requirements: [b("Two-page motivation letter + research statement", "Thư động lực 2 trang + research statement"), b("2–3 reference letters", "2–3 thư giới thiệu"), b("6-month exchange with co-advisor", "Trao đổi 6 tháng với GS đồng hướng dẫn")],
    facts: [
      f("status", "The call for a 2027 start closed on 31 October 2026 (23:59 AoE); referees had until 25 November 2026. The next call has not been announced.", "Đợt tuyển nhập học 2027 đã đóng ngày 31/10/2026 (23:59 AoE); thư giới thiệu đến 25/11/2026. Đợt sau chưa công bố.", "https://ellis.eu/news/ellis-phd-program-call-for-applications-2026"),
      f("money", "Pay and contract come from the primary advisor's institution; ELLIS does not publish one stipend figure.", "Lương và hợp đồng do trường của giáo sư hướng dẫn chính trả; ELLIS không công bố một mức chung.", "https://ellis.eu/news/ellis-phd-program-call-for-applications-2026"),
      f("eligibility", "At least 6 months' exchange with the co-advisor in another country; the PhD degree must come from a European institution. Under 5% of registered applicants are accepted.", "Phải trao đổi ít nhất 6 tháng với giáo sư đồng hướng dẫn ở nước khác; bằng PhD do một trường ở châu Âu cấp. Tỷ lệ đỗ dưới 5% số người đăng ký.", "https://ellis.eu/news/ellis-phd-program-call-for-applications-2026"),
      f("documents", "Online form with field and advisor preferences, a two-page motivation letter with a research statement, degrees and experience, 2–3 referees.", "Đơn trực tuyến chọn lĩnh vực và giáo sư, thư động lực 2 trang kèm research statement, bằng cấp, 2–3 người giới thiệu.", "https://ellis.eu/news/ellis-phd-program-call-for-applications-2026"),
    ],
  },
  "imprs-is": {
    hosts: [{ name: "Max Planck Institute for Intelligent Systems", place: b("Tübingen & Stuttgart, Germany", "Tübingen & Stuttgart, Đức") }, { name: "University of Tübingen", place: b("Tübingen, Germany", "Tübingen, Đức") }, { name: "University of Stuttgart", place: b("Stuttgart, Germany", "Stuttgart, Đức") }],
    payText: b("≥ 75% of a German E13 salary (TVöD/TV-L)", "≥ 75% lương bậc E13 của Đức (TVöD/TV-L)"),
    window: b("Closed · portal usually open July–November", "Đã đóng · cổng thường mở tháng 7–11"),
    ranking: { text: b("Univ. Tübingen: QS 2027 #=230", "ĐH Tübingen: QS 2027 hạng =230"), source: "https://www.topuniversities.com/universities/eberhard-karls-universitat-tubingen", official: true },
    requirements: [b("Master's in a related field", "Thạc sĩ ngành liên quan"), b("Evidence of English", "Chứng minh tiếng Anh"), b("GRE/TOEFL optional", "GRE/TOEFL không bắt buộc")],
    facts: [
      f("status", "The portal usually opens between July and November each year; the last round closed on 16 November 2025. The next deadline is posted on the application page.", "Cổng nộp thường mở từ tháng 7 đến tháng 11 hằng năm; đợt gần nhất đóng 16/11/2025. Hạn đợt tới sẽ đăng trên trang nộp hồ sơ.", "https://imprs.is.mpg.de/faqs"),
      f("money", "Three-year full-time employment contract paid at least 75% of an E13 salary on the German public pay scale (TVöD/TV-L).", "Hợp đồng lao động toàn thời gian 3 năm, lương ít nhất 75% bậc E13 theo thang lương công của Đức (TVöD/TV-L).", "https://imprs.is.mpg.de/faqs"),
      f("eligibility", "A master's degree (or finishing one) in a related field and good English; GRE and TOEFL are optional.", "Có (hoặc sắp có) bằng thạc sĩ ngành liên quan và tiếng Anh tốt; GRE, TOEFL không bắt buộc.", "https://imprs.is.mpg.de/faqs"),
    ],
    durationYears: 3,
  },
  cls: {
    hosts: [{ name: "ETH Zürich", place: b("Zürich, Switzerland", "Zürich, Thuỵ Sĩ") }, { name: "Max Planck Institute for Intelligent Systems", place: b("Tübingen & Stuttgart, Germany", "Tübingen & Stuttgart, Đức") }, { name: "ELLIS Institute Tübingen", place: b("Tübingen, Germany", "Tübingen, Đức") }],
    hostsNote: b("PhD degree from ETH Zürich; time split between Zürich and Germany.", "Bằng PhD do ETH Zürich cấp; thời gian chia giữa Zürich và Đức."),
    window: b("Closed · applications September–October each year", "Đã đóng · nộp tháng 9–10 hằng năm"),
    ranking: { text: b("ETH Zürich: QS 2027 #=8", "ETH Zürich: QS 2027 hạng =8"), source: "https://www.topuniversities.com/universities/eth-zurich", official: true },
    requirements: [b("Excellent master's", "Thạc sĩ loại xuất sắc"), b("Reference letters", "Thư giới thiệu"), b("2–5 min research video (long-list)", "Video nghiên cứu 2–5 phút (vòng 2)")],
    facts: [
      f("status", "One selection a year: applications run September–October for a PhD starting the following year, so the round for 2027 has closed.", "Mỗi năm tuyển một lần: nộp tháng 9–10 để bắt đầu PhD năm sau, nên đợt cho năm 2027 đã đóng.", "https://learning-systems.org/apply"),
      f("eligibility", "An excellent master's in computer science, physics, engineering, applied maths, neuroscience or similar; good English (TOEFL/GRE not required). Degree awarded by ETH Zürich.", "Bằng thạc sĩ loại xuất sắc ngành khoa học máy tính, vật lý, kỹ thuật, toán ứng dụng, thần kinh học…; tiếng Anh tốt (không bắt buộc TOEFL/GRE). Bằng PhD do ETH Zürich cấp.", "https://learning-systems.org/apply"),
      f("documents", "All parts, references included, by the deadline; long-listed applicants send a 2–5 minute research video.", "Nộp đủ mọi phần, cả thư giới thiệu, trước hạn; ai vào danh sách dài phải gửi video nghiên cứu 2–5 phút.", "https://learning-systems.org/apply"),
    ],
  },
  mbzuai: {
    hosts: [{ name: "MBZUAI", place: b("Masdar City, Abu Dhabi, UAE", "Masdar City, Abu Dhabi, UAE") }],
    window: b("Closed 15 Dec 2026 · results by 31 Mar 2027", "Đã đóng 15/12/2026 · kết quả trước 31/3/2027"),
    ranking: { text: b("≈ #10 worldwide on CSRankings for AI fields (as stated by MBZUAI, Feb 2026)", "≈ hạng 10 thế giới trên CSRankings về AI (MBZUAI tự công bố, 2/2026)"), source: "https://mbzuai.ac.ae/ar/?p=30585", official: false },
    stipend: { amount: 17500, amountMax: null, currency: "AED", period: "month", basis: "unknown" },
    stipendSource: { source: "https://mbzuai.ac.ae/study/admission-process", official: false, note: b("International PhD rate; AED 7,500 a month is deducted for housing.", "Mức cho NCS quốc tế; trừ 7.500 AED/tháng tiền nhà.") },
    facts: [
      f("status", "Fall 2027 applications closed on 15 December 2026 (17:00 Gulf time); decisions by 31 March 2027, reply by 15 April 2027.", "Hạn nộp nhập học mùa thu 2027 đã đóng ngày 15/12/2026 (17:00 giờ Vùng Vịnh); có kết quả trước 31/3/2027, trả lời trước 15/4/2027.", "https://mbzuai.ac.ae/study/admission-process"),
      f("money", "International PhD students: AED 17,500 a month, minus AED 7,500 for housing.", "NCS quốc tế: 17.500 AED/tháng, trừ 7.500 AED tiền nhà.", "https://mbzuai.ac.ae/study/admission-process", false),
    ],
    deadlines: [
      { kind: "decision", date: "2027-03-31", time: "17:00", timezone: "Asia/Dubai", label: "Fall 2027 decisions" },
      { kind: "reply", date: "2027-04-15", time: null, timezone: "Asia/Dubai", label: "Offer response" },
    ],
  },
  kaust: {
    hosts: [{ name: "KAUST", place: b("Thuwal, Saudi Arabia (Red Sea coast)", "Thuwal, Ả Rập Xê-út (bờ Biển Đỏ)") }],
    window: b("Open · round 2 closes 3 Jan 2027", "Đang mở · đợt 2 hạn 3/1/2027"),
    ranking: { text: b("QS by subject 2026: world top 100 in 8 subjects", "QS theo ngành: top 100 thế giới ở 8 ngành"), source: "https://www.kaust.edu.sa/news/kaust-world-top-100-eight-subjects-saudi-arabia-leads-four", official: true },
    stipendSource: { source: "https://admissions.kaust.edu.sa/fees-funding", official: true, note: b("Plus tuition, housing and insurance.", "Chưa kể học phí, nhà ở và bảo hiểm được trả riêng.") },
    facts: [
      f("deadline", "Fall 2027 (MS, MS/PhD, PhD): round 2 closes 3 January 2027, decisions by 17 March 2027, term starts 29 August 2027. Dates marked tentative.", "Nhập học mùa thu 2027 (MS, MS/PhD, PhD): đợt 2 hạn 3/1/2027, có kết quả trước 17/3/2027, nhập học 29/8/2027. Trường ghi là lịch dự kiến.", "https://admissions.kaust.edu.sa/how-to-apply/admission-timelines"),
      f("money", "Fellowship: tuition and bench fees (up to USD 35,000/year) plus a PhD stipend of USD 25,000–30,000/year, housing, health insurance and relocation support.", "Fellowship: học phí và phí phòng lab (tới 35.000 USD/năm), sinh hoạt phí PhD 25.000–30.000 USD/năm, nhà ở, bảo hiểm y tế, hỗ trợ chuyển đến.", "https://admissions.kaust.edu.sa/fees-funding"),
      f("eligibility", "No separate fellowship form: admitted students receive it; some externally funded students may not.", "Không có đơn riêng: trúng tuyển là được xét fellowship; người có tài trợ bên ngoài có thể không được.", "https://admissions.kaust.edu.sa/fees-funding"),
    ],
    deadlines: [
      { kind: "application", date: "2027-01-03", time: null, timezone: "Asia/Riyadh", label: "Fall 2027 round 2" },
      { kind: "decision", date: "2027-03-17", time: null, timezone: "Asia/Riyadh", label: "Round 2 decisions" },
      { kind: "start", date: "2027-08-29", time: null, timezone: "Asia/Riyadh", label: "Fall 2027 start" },
    ],
    stipend: { amount: 25000, amountMax: 30000, currency: "USD", period: "year", basis: "unknown" },
  },
  ista: {
    hosts: [{ name: "ISTA", place: b("Klosterneuburg, near Vienna, Austria", "Klosterneuburg, gần Vienna, Áo") }],
    window: b("Open · closes 8 Jan 2027", "Đang mở · hạn 8/1/2027"),
    requirements: [b("Bachelor's or master's", "Cử nhân hoặc thạc sĩ"), b("Statement of purpose", "Statement of purpose"), b("Transcripts (English + original)", "Bảng điểm (tiếng Anh + bản gốc)"), b("CV", "CV"), b("Reference letters", "Thư giới thiệu")],
    stipend: { amount: 3053, amountMax: 3673, currency: "EUR", period: "month", basis: "gross" },
    stipendSource: { source: "https://phd.ista.ac.at/?p=6409", official: true, note: b("2026 gross salary, paid 14 times a year.", "Lương gộp 2026, trả 14 lần/năm.") },
    facts: [
      f("deadline", "Intake 2027: apply by 8 January 2027, 15:00 CET; reference letters by 12 January 2027, 23:59 CET. Interviews late February–early March.", "Đợt 2027: hạn 8/1/2027, 15:00 giờ CET; thư giới thiệu đến 12/1/2027, 23:59 CET. Phỏng vấn cuối tháng 2 – đầu tháng 3.", "https://phd.ista.ac.at/phd-application-admission/"),
      f("money", "2026 gross salary EUR 3,053–3,673 a month, paid 14 times a year; raised after the qualifying exam (about 1.5 years in).", "Lương gộp 2026: 3.053–3.673 EUR/tháng, trả 14 lần/năm; tăng sau kỳ thi qualifying (khoảng năm thứ 1,5).", "https://phd.ista.ac.at/?p=6409"),
      f("eligibility", "Bachelor's and master's graduates may apply.", "Người có bằng cử nhân hoặc thạc sĩ đều được nộp.", "https://phd.ista.ac.at/phd-application-admission/"),
      f("documents", "Statement of purpose, transcripts in English and the original language, CV, referees' details.", "Statement of purpose, bảng điểm bằng tiếng Anh và tiếng gốc, CV, thông tin người giới thiệu.", "https://phd.ista.ac.at/phd-application-admission/"),
    ],
    deadlines: [
      { kind: "application", date: "2027-01-08", time: "15:00", timezone: "Europe/Vienna", label: "ISTA intake 2027" },
      { kind: "references", date: "2027-01-12", time: "23:59", timezone: "Europe/Vienna", label: "ISTA reference letters" },
    ],
  },
  oist: {
    hosts: [{ name: "OIST", place: b("Onna, Okinawa, Japan", "Onna, Okinawa, Nhật Bản") }],
    window: b("Closed · next round opens around late July", "Đã đóng · đợt sau mở khoảng cuối tháng 7"),
    ranking: { text: b("ARWU 2026: #401–500", "ARWU (Thượng Hải) 2026: hạng 401–500"), source: "https://www.shanghairanking.com/universities/okinawa-institute-of-science-and-technology-graduate-university", official: true },
    requirements: [b("Bachelor's or master's", "Cử nhân hoặc thạc sĩ"), b("Statement of purpose (≤800 words)", "Statement of purpose (≤800 từ)"), b("2–5 recommendation letters", "2–5 thư giới thiệu"), b("TOEFL/IELTS if needed", "TOEFL/IELTS nếu cần"), b("Fee JPY 5,000", "Lệ phí 5.000 yên")],
    stipendSource: { source: "https://www.oist.jp/education/student-support", official: true, note: b("Taxable; tuition is paid out of it.", "Chịu thuế; học phí trả từ khoản này.") },
    facts: [
      f("status", "The round for 2027 closed on 15 November 2026 (23:59 JST); interviews 18 January – 7 February 2027. Applications opened on 31 July 2026.", "Đợt nhập học 2027 đã đóng 15/11/2026 (23:59 JST); phỏng vấn 18/1 – 7/2/2027. Năm nay cổng mở từ 31/7.", "https://www.oist.jp/admissions/phd-program/apply-phd"),
      f("money", "About JPY 2.6 million a year (taxable) in the first year, rising to about JPY 3.6 million; the support also pays tuition. Campus flat from JPY 21,600/month.", "Khoảng 2,6 triệu yên/năm (chịu thuế) năm đầu, tăng dần tới khoảng 3,6 triệu yên; khoản này đã gồm học phí. Phòng ở trường từ 21.600 yên/tháng.", "https://www.oist.jp/education/student-support"),
      f("duration", "Fully funded 5-year programme.", "Chương trình 5 năm, tài trợ toàn phần.", "https://www.oist.jp/admissions"),
      f("documents", "Transcripts and diploma, statement of purpose (max 800 words), CV, 2–5 recommendation letters, TOEFL/IELTS if not taught in English, passport, photo; GRE optional; fee JPY 5,000.", "Bảng điểm và bằng, statement of purpose (tối đa 800 từ), CV, 2–5 thư giới thiệu, TOEFL/IELTS nếu không học bằng tiếng Anh, hộ chiếu, ảnh; GRE tuỳ chọn; lệ phí 5.000 yên.", "https://www.oist.jp/admissions/phd-program/apply-phd"),
    ],
    stipend: { amount: 2600000, amountMax: 3600000, currency: "JPY", period: "year", basis: "unknown" },
    durationYears: 5,
  },
  singa: {
    hosts: [],
    hostsNote: b("PhD at a Singapore university, research at an A*STAR institute.", "Học PhD tại một trường ở Singapore, nghiên cứu ở viện A*STAR."),
    window: b("Past pattern: 1 June and 1 December", "Theo các năm trước: hạn 1/6 và 1/12"),
    stipend: { amount: 2700, amountMax: null, currency: "SGD", period: "month", basis: "unknown" },
    stipendSource: { source: "https://www.universite-paris-saclay.fr/sites/default/files/2023-09/astar_international_awards_-_july_2023.pdf", official: false, note: b("2023 figure.", "Số liệu năm 2023.") },
    facts: [
      f("deadline", "In past years: 1 December for the August intake, 1 June for the January intake. The SINGA page is currently missing from the A*STAR site.", "Các năm trước: hạn 1/12 cho kỳ nhập học tháng 8, 1/6 cho kỳ tháng 1. Trang SINGA hiện không còn trên web A*STAR.", "https://www.universite-paris-saclay.fr/sites/default/files/2023-09/astar_international_awards_-_july_2023.pdf", false),
      f("money", "S$2,700 per month plus full tuition (2023 brochure).", "2.700 SGD/tháng kèm toàn bộ học phí (tài liệu năm 2023).", "https://www.universite-paris-saclay.fr/sites/default/files/2023-09/astar_international_awards_-_july_2023.pdf", false),
    ],
  },
  msca: {
    hosts: [],
    hostsNote: b("Universities, institutes and companies in each EU-funded network, in EU and associated countries.", "Trường, viện, công ty trong từng mạng lưới do EU tài trợ, ở các nước EU và liên kết."),
    window: b("Each position has its own deadline (EURAXESS)", "Mỗi vị trí có hạn riêng (EURAXESS)"),
    stipend: { amount: 4960, amountMax: null, currency: "EUR", period: "month", basis: "gross" },
    stipendSource: { source: "https://www.horizon-europe.gouv.fr/programme-de-travail-amsc-2026-2027-les-nouveautes-42527", official: true, note: b("EUR 4,250 living + EUR 710 mobility, gross employer cost before the country coefficient; take-home pay is lower.", "4.250 € sinh hoạt + 710 € di chuyển, là chi phí gộp trước hệ số nước; lương thực nhận thấp hơn.") },
    facts: [
      f("status", "No central deadline: each network advertises its own positions (on EURAXESS) with its own closing date.", "Không có hạn chung: mỗi mạng lưới đăng vị trí riêng (trên EURAXESS) với hạn riêng.", "https://marie-sklodowska-curie-actions.ec.europa.eu/actions/doctoral-networks"),
      f("money", "2026–27 unit costs: living allowance EUR 4,250 a month (× the host country's coefficient) + mobility EUR 710, + family EUR 660 if applicable. These are gross employer costs; each advert states the salary.", "Đơn giá 2026–27: sinh hoạt 4.250 EUR/tháng (× hệ số nước sở tại) + di chuyển 710 EUR, + gia đình 660 EUR nếu có. Đây là chi phí gộp của đơn vị tuyển; lương cụ thể ghi trong từng tin.", "https://www.horizon-europe.gouv.fr/programme-de-travail-amsc-2026-2027-les-nouveautes-42527"),
      f("eligibility", "You must not hold a doctorate when recruited; fellowships last 3–36 months (up to 48 in joint doctorates).", "Chưa có bằng tiến sĩ khi được tuyển; thời gian 3–36 tháng (tới 48 tháng với chương trình đồng cấp bằng).", "https://marie-sklodowska-curie-actions.ec.europa.eu/actions/doctoral-networks"),
    ],
  },
  daad: {
    hosts: [],
    hostsNote: b("A German university or research institute that accepts you.", "Một trường đại học hoặc viện nghiên cứu ở Đức nhận bạn."),
    window: b("Online applications paused (DAAD IT incident)", "Tạm dừng nộp trực tuyến (sự cố IT của DAAD)"),
    stipendSource: { source: "https://www2.daad.de/deutschland/stipendium/datenbank/en/21148-scholarship-database/?detail=57135739", official: false },
    facts: [
      f("status", "Note: after a cyber-attack on 17 December, DAAD switched off its online application system; no applications can be submitted for now.", "Lưu ý: sau vụ tấn công mạng ngày 17/12, DAAD đã tắt hệ thống nộp hồ sơ trực tuyến; hiện chưa nộp được.", "https://www.daad-vietnam.vn/en/"),
      f("money", "EUR 1,300 per month for doctoral candidates; one listing for funding from 2027 states EUR 1,400.", "1.300 EUR/tháng cho nghiên cứu sinh; một tin cho đợt tài trợ từ 2027 ghi 1.400 EUR.", "https://www2.daad.de/deutschland/stipendium/datenbank/en/21148-scholarship-database/?detail=57135739", false),
      f("deadline", "Last cycle (funding from October 2026) closed 21 October 2025. Vietnamese applicants go through DAAD Hanoi.", "Đợt trước (tài trợ từ 10/2026) đóng 21/10/2025. Ứng viên Việt Nam nộp qua DAAD Hà Nội.", "https://www2.daad.de/deutschland/stipendium/datenbank/en/21148-scholarship-database/?detail=57135739", false),
    ],
    stipend: { amount: 1300, amountMax: null, currency: "EUR", period: "month", basis: "unknown" },
  },
  swiss: {
    hosts: [],
    hostsNote: b("A Swiss public university (incl. ETH Zürich and EPFL) with a professor who agrees to supervise you.", "Một trường công lập ở Thuỵ Sĩ (kể cả ETH Zürich, EPFL) có giáo sư đồng ý hướng dẫn."),
    window: b("Closed for Vietnam (24 Nov 2026)", "Đã đóng cho Việt Nam (24/11/2026)"),
    requirements: [b("Master's degree", "Đã có bằng thạc sĩ"), b("Age 35 or under", "Tối đa 35 tuổi")],
    stipendSource: { source: "https://www.sbfi.admin.ch/scholarships_en", official: true },
    facts: [
      f("money", "Research scholarship CHF 2,450 per month; maximum age 35; for researchers who already hold a master's.", "Học bổng nghiên cứu 2.450 CHF/tháng; tối đa 35 tuổi; dành cho người đã có bằng thạc sĩ.", "https://www.sbfi.admin.ch/scholarships_en"),
      f("deadline", "Deadline for Vietnam (2027–28): 24 November 2026, now passed. Scholarships start 1 September 2027 for 12 months at first.", "Hạn cho Việt Nam (2027–28): 24/11/2026, đã qua. Học bổng bắt đầu 1/9/2027, ban đầu 12 tháng.", "https://jobs.neu.edu.vn/posts/thuy-si-hoc-bong-xuat-sac-cua-chinh-phu-ban-phan-bac-tien-si-nghien-cuu-sinh-2027-2028-202608201611", false),
    ],
    stipend: { amount: 2450, amountMax: null, currency: "CHF", period: "month", basis: "unknown" },
  },
  eiffel: {
    hosts: [],
    hostsNote: b("A French university or grande école, which nominates you.", "Một trường đại học hoặc grande école ở Pháp, trường đó đề cử bạn."),
    window: b("Through a French university · ask its internal deadline", "Qua trường ở Pháp · hỏi hạn nội bộ của trường"),
    stipendSource: { source: "https://www.campusfrance.org/en/the-france-excellence-eiffel-scholarship-program", official: true, note: b("Tuition not covered.", "Không gồm học phí.") },
    facts: [
      f("money", "Doctoral holders receive EUR 2,000 per month (from January 2026) plus international and national travel, insurance and housing search. Tuition is not covered.", "Nghiên cứu sinh nhận 2.000 EUR/tháng (từ 1/2026), kèm vé máy bay, đi lại trong nước, bảo hiểm, hỗ trợ tìm nhà. Không trả học phí.", "https://www.campusfrance.org/en/the-france-excellence-eiffel-scholarship-program"),
      f("eligibility", "Only French institutions can apply, on your behalf; applications sent by students are ineligible. Ask the university's international office for its internal deadline.", "Chỉ trường ở Pháp được nộp thay bạn; hồ sơ sinh viên tự gửi bị loại. Hãy hỏi phòng quan hệ quốc tế của trường về hạn nội bộ.", "https://www.campusfrance.org/en/the-france-excellence-eiffel-scholarship-program"),
      f("deadline", "Institutions submit nominees by 6 January 2027; results the week of 12 April 2027.", "Trường gửi đề cử trước 6/1/2027; có kết quả trong tuần 12/4/2027.", "https://www.opportunitiesforafricans.com/the-french-government-eiffel-excellence-scholarship-programme-2027/", false),
    ],
    stipend: { amount: 2000, amountMax: null, currency: "EUR", period: "month", basis: "unknown" },
  },
  mext: {
    hosts: [],
    hostsNote: b("A Japanese university you list in the application.", "Một trường đại học Nhật mà bạn chọn trong hồ sơ."),
    window: b("Next embassy round around April–May 2027", "Đợt Đại sứ quán sau: khoảng tháng 4–5/2027"),
    requirements: [b("Embassy recommendation", "Đại sứ quán tiến cử"), b("Health certificate", "Giấy khám sức khoẻ"), b("Recommendation letter", "Thư giới thiệu")],
    stipend: { amount: 145000, amountMax: null, currency: "JPY", period: "month", basis: "unknown" },
    stipendSource: { source: "https://www.kochi-tech.ac.jp/english/admission/other_scholarhip_information/mext-scholarship-embassy-recommendation.html", official: false, note: b("Doctoral course rate.", "Mức cho bậc tiến sĩ.") },
    facts: [
      f("status", "Embassy recruitment runs April–May of the year before arrival, first screening May–July; the round for 2027 arrivals is over. Check the Japanese Embassy in Hanoi for the 2028 round.", "Đại sứ quán tuyển vào tháng 4–5 của năm trước khi sang Nhật, vòng 1 tháng 5–7; đợt cho năm 2027 đã xong. Theo dõi Đại sứ quán Nhật tại Hà Nội cho đợt 2028.", "https://www.studyinjapan.go.jp/en/smap-stopj-applications-research.html"),
      f("money", "Doctoral course: JPY 145,000 a month; entrance, exam and tuition fees are waived.", "Bậc tiến sĩ: 145.000 yên/tháng; miễn phí nhập học, phí thi và học phí.", "https://www.kochi-tech.ac.jp/english/admission/other_scholarhip_information/mext-scholarship-embassy-recommendation.html", false),
      f("documents", "Application forms, health certificate and recommendation letter, submitted to the embassy (not to MEXT).", "Đơn, giấy khám sức khoẻ, thư giới thiệu, nộp cho Đại sứ quán (không gửi MEXT).", "https://www.studyinjapan.go.jp/en/smap-stopj-applications-research.html"),
    ],
  },
  gks: {
    hosts: [],
    hostsNote: b("A Korean university from NIIED's list for that year.", "Một trường ở Hàn Quốc trong danh sách NIIED năm đó."),
    window: b("Usually February–March", "Thường nộp tháng 2–3"),
    requirements: [b("Under 40", "Dưới 40 tuổi"), b("Bachelor's or master's", "Đã có cử nhân / thạc sĩ"), b("1 year of Korean first", "Học tiếng Hàn 1 năm trước")],
    stipend: { amount: 1000000, amountMax: null, currency: "KRW", period: "month", basis: "unknown" },
    stipendSource: { source: "https://graduate2.korea.ac.kr/scholarship/gkscholarships.html", official: false, note: b("Plus a research allowance.", "Cộng thêm trợ cấp nghiên cứu.") },
    facts: [
      f("status", "Usual timetable: announcement in February, applications February–March, results in June.", "Lịch thường lệ: công bố tháng 2, nộp tháng 2–3, có kết quả tháng 6.", "https://www.studyinkorea.go.kr/ko/plan/scholarship.do?tab=gks-tab1"),
      f("duration", "1 year of Korean language training + 3 years for a doctorate. Covers airfare, language training, tuition and a monthly allowance.", "1 năm học tiếng Hàn + 3 năm tiến sĩ. Gồm vé máy bay, học tiếng, học phí và sinh hoạt phí hằng tháng.", "https://www.studyinkorea.go.kr/ko/plan/scholarship.do?tab=gks-tab1"),
      f("money", "Monthly allowance KRW 1,000,000 plus a research allowance (Korea University's GKS page).", "Sinh hoạt phí 1.000.000 KRW/tháng cộng trợ cấp nghiên cứu (theo trang GKS của ĐH Korea).", "https://graduate2.korea.ac.kr/scholarship/gkscholarships.html", false),
      f("eligibility", "Under 40; bachelor's or master's degree completed.", "Dưới 40 tuổi; đã có bằng cử nhân hoặc thạc sĩ.", "https://www.studyinkorea.go.kr/ko/plan/scholarship.do?tab=gks-tab1"),
    ],
    durationYears: 4,
  },
  csc: {
    hosts: [],
    hostsNote: b("A Chinese university that takes Chinese Government Scholarship students.", "Một trường ở Trung Quốc nhận sinh viên học bổng Chính phủ."),
    window: b("Per university · mostly January–March 2027", "Theo từng trường · phần lớn tháng 1–3/2027"),
    stipendSource: { source: "https://www.scholarshipsads.com/chinese-government-scholarship-hainan-normal-university", official: false },
    facts: [
      f("money", "Doctoral students: CNY 3,500 per month, plus tuition, accommodation and medical insurance.", "Nghiên cứu sinh: 3.500 CNY/tháng, kèm học phí, chỗ ở và bảo hiểm y tế.", "https://www.scholarshipsads.com/chinese-government-scholarship-hainan-normal-university", false),
      f("deadline", "Each university sets its own date, mostly January–March 2027 (e.g. 12 January 2027 at Hainan Normal University).", "Mỗi trường đặt hạn riêng, phần lớn trong tháng 1–3/2027 (ví dụ ĐH Sư phạm Hải Nam: 12/1/2027).", "https://www.scholarshipsads.com/chinese-government-scholarship-hainan-normal-university", false),
    ],
    stipend: { amount: 3500, amountMax: null, currency: "CNY", period: "month", basis: "unknown" },
  },
  hkpfs: {
    hosts: [{ name: "HKU", place: b("Hong Kong", "Hồng Kông") }, { name: "CUHK", place: b("Hong Kong", "Hồng Kông") }, { name: "HKUST", place: b("Hong Kong", "Hồng Kông") }, { name: "PolyU", place: b("Hong Kong", "Hồng Kông") }, { name: "CityUHK", place: b("Hong Kong", "Hồng Kông") }, { name: "HKBU", place: b("Hong Kong", "Hồng Kông") }, { name: "Lingnan University", place: b("Hong Kong", "Hồng Kông") }, { name: "EdUHK", place: b("Hong Kong", "Hồng Kông") }],
    hostsNote: b("The eight UGC-funded universities in Hong Kong.", "Tám trường đại học công lập (UGC) ở Hồng Kông."),
    window: b("Closed 1 Dec 2026", "Đã đóng 1/12/2026"),
    stipendSource: { source: "https://www.cityu.edu.hk/cc/programmes/research-degree-programmes/hong-kong-phd-fellowship-scheme", official: true, note: b("Plus HK$14,400 a year for travel.", "Cộng 14.400 HKD/năm đi hội nghị.") },
    facts: [
      f("status", "Initial application for 2027/28 closed on 1 December 2026 (23:59 Hong Kong time).", "Đơn đăng ký ban đầu cho năm 2027/28 đã đóng ngày 1/12/2026 (23:59 giờ Hồng Kông).", "https://cerg1.ugc.edu.hk/hkpfs/apply.html"),
      f("money", "HK$344,400 a year (2026/27) plus HK$14,400 a year for conferences and research travel, for up to 3 years.", "344.400 HKD/năm (2026/27) cộng 14.400 HKD/năm đi hội nghị, nghiên cứu, tối đa 3 năm.", "https://cerg1.ugc.edu.hk/hkpfs/index.html"),
      f("money", "For 2027/28 the stipend is HK$28,700 a month.", "Năm 2027/28 sinh hoạt phí là 28.700 HKD/tháng.", "https://www.cityu.edu.hk/cc/programmes/research-degree-programmes/hong-kong-phd-fellowship-scheme"),
    ],
    stipend: { amount: 28700, amountMax: null, currency: "HKD", period: "month", basis: "unknown" },
    durationYears: 3,
  },
  taiwan: {
    hosts: [],
    hostsNote: b("A university in Taiwan recognised by the Ministry of Education.", "Một trường ở Đài Loan được Bộ Giáo dục công nhận."),
    window: b("2027 call not yet published (last closed 31 Mar)", "Đợt 2027 chưa công bố (đợt trước đóng 31/3)"),
    stipendSource: { source: "https://www.roc-taiwan.org/uploads/sites/172/2026/01/2026-Taiwan-Scholarship-Guidelines.pdf", official: true },
    facts: [
      f("money", "Postgraduate stipend NTD 20,000 per month (2026 guidelines).", "Sinh hoạt phí sau đại học 20.000 TWD/tháng (hướng dẫn năm 2026).", "https://www.roc-taiwan.org/uploads/sites/172/2026/01/2026-Taiwan-Scholarship-Guidelines.pdf"),
      f("deadline", "The 2026 round for Vietnam closed 31 March 2026; the 2027 call has not been published. Universities also set their own admission deadlines.", "Đợt 2026 cho Việt Nam đóng 31/3/2026; đợt 2027 chưa công bố. Mỗi trường còn có hạn tuyển sinh riêng.", "https://www.roc-taiwan.org/vn_vi/post/9324.html"),
    ],
    stipend: { amount: 20000, amountMax: null, currency: "TWD", period: "month", basis: "unknown" },
  },
  rtp: {
    hosts: [],
    hostsNote: b("An Australian university; each university awards its own RTP places.", "Một trường ở Úc; mỗi trường tự xét suất RTP."),
    window: b("Per university, with the PhD application", "Theo từng trường, cùng hồ sơ PhD"),
    stipendSource: { source: "https://www.education.gov.au/research-block-grants/research-training-program", official: true, note: b("Federal minimum; many universities pay more.", "Mức sàn; nhiều trường trả cao hơn.") },
    facts: [
      f("money", "Federal base stipend AUD 34,315/year in 2026 and AUD 35,550 in 2027.", "Mức sàn của Chính phủ: 34.315 AUD/năm (2026), 35.550 AUD (2027).", "https://www.education.gov.au/research-block-grants/research-training-program"),
      f("eligibility", "Open to international students; awarded by each university with the PhD application, deadlines set by the university. Universities may pay more than the base (Sydney: AUD 42,754 in 2026).", "Nhận sinh viên quốc tế; từng trường xét cùng hồ sơ PhD, hạn do trường quy định. Trường có thể trả cao hơn mức sàn (Sydney: 42.754 AUD năm 2026).", "https://www.sydney.edu.au/scholarships/australian-government-research-training-program/rtp-international.html"),
    ],
    stipend: { amount: 34315, amountMax: null, currency: "AUD", period: "year", basis: "unknown" },
  },
  fulbright: {
    hosts: [],
    hostsNote: b("A U.S. university hosts your 6–10 months of research; you stay enrolled in Vietnam.", "Một trường ở Mỹ nhận bạn nghiên cứu 6–10 tháng; bạn vẫn học tiến sĩ ở Việt Nam."),
    window: b("Closed · last deadline 15 May", "Đã đóng · hạn đợt trước 15/5"),
    requirements: [b("Master's degree", "Có bằng thạc sĩ"), b("PhD student in Vietnam", "Đang học tiến sĩ tại Việt Nam"), b("IELTS 5.5 / TOEFL iBT 51", "IELTS 5.5 / TOEFL iBT 51"), b("Research proposal 3–5 pages", "Đề cương 3–5 trang"), b("Essay 1,000 words", "Bài luận 1.000 từ"), b("3 recommendation letters", "3 thư giới thiệu")],
    facts: [
      f("status", "Fulbright Visiting Student Researcher 2027–28 (for PhD students enrolled in Vietnam, science & technology): applications closed 15 May 2026, 17:00 Vietnam time. Up to 5 full awards a year for 6–10 months of research at a U.S. university, non-degree.", "Fulbright Visiting Student Researcher 2027–28 (cho nghiên cứu sinh đang học tại Việt Nam, khoa học & công nghệ): hạn đã đóng 17:00 ngày 15/5/2026. Tối đa 5 suất toàn phần/năm, nghiên cứu 6–10 tháng tại một trường Mỹ, không cấp bằng.", "https://hcmus.edu.vn/wp-content/uploads/2026/02/Thong-bao-Hoc-bong-Nghien-cuu-sinh-Fulbright-nam-hoc-2027-2028.pdf"),
      f("money", "Monthly living allowance, health insurance and one round-trip ticket Vietnam–U.S.", "Trợ cấp sinh hoạt hằng tháng, bảo hiểm y tế, một vé máy bay khứ hồi Việt Nam – Mỹ.", "https://hcmus.edu.vn/wp-content/uploads/2026/02/Thong-bao-Hoc-bong-Nghien-cuu-sinh-Fulbright-nam-hoc-2027-2028.pdf"),
      f("eligibility", "Vietnamese citizen (no dual citizenship) living in Vietnam, with a master's, currently a PhD student in Vietnam; TOEFL iBT 51 / IELTS 5.5 / Duolingo 85 (taken after 15 May 2024); must return to Vietnam afterwards.", "Công dân Việt Nam (không hai quốc tịch), cư trú tại Việt Nam, có bằng thạc sĩ, đang học tiến sĩ tại Việt Nam; TOEFL iBT 51 / IELTS 5.5 / Duolingo 85 (thi sau 15/5/2024); phải về nước sau chương trình.", "https://hcmus.edu.vn/wp-content/uploads/2026/02/Thong-bao-Hoc-bong-Nghien-cuu-sinh-Fulbright-nam-hoc-2027-2028.pdf"),
      f("documents", "Online form, PhD enrolment letter, degrees and transcripts, English score, 3–5 page research proposal, personal essay (1,000 words), CV, three recommendation letters.", "Đơn trực tuyến, giấy xác nhận đang học tiến sĩ, bằng và bảng điểm, chứng chỉ tiếng Anh, đề cương nghiên cứu 3–5 trang, bài luận cá nhân (1.000 từ), CV, ba thư giới thiệu.", "https://hcmus.edu.vn/wp-content/uploads/2026/02/Thong-bao-Hoc-bong-Nghien-cuu-sinh-Fulbright-nam-hoc-2027-2028.pdf"),
    ],
  },
  vinif: {
    hosts: [],
    hostsNote: b("A university or research institute in Vietnam.", "Một trường hoặc viện nghiên cứu ở Việt Nam."),
    window: b("Yearly call on vinif.org", "Thông báo hằng năm trên vinif.org"),
    facts: [
      f("status", "VinIF runs master's and doctoral scholarships every year for science, technology, engineering, medicine, economics and education at Vietnamese institutions; amounts and dates are set in each year's call.", "VinIF có học bổng thạc sĩ, tiến sĩ trong nước hằng năm cho khoa học, công nghệ, kỹ thuật, y, kinh tế, giáo dục; số tiền và hạn nộp ghi trong thông báo từng năm.", "https://vinif.org/en/"),
    ],
  },
};
