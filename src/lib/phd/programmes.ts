/**
 * Well-known PhD scholarship and funded-programme schemes, curated by hand with official links
 * (checked December 2026). Only stable facts are listed: deadlines and amounts change every year
 * and must be read on the official page.
 */
import type { Cover } from "@/lib/phd/types";

export type ProgrammeField = "any" | "stem" | "cs";

export interface Programme {
  id: string;
  name: string;
  provider: string;
  /** ISO country codes where the PhD takes place ("EU" for several European countries). */
  countries: string[];
  field: ProgrammeField;
  fullyFunded: boolean;
  covers: Cover[];
  url: string;
  note: { en: string; vi: string };
}

export const PROGRAMMES: Programme[] = [
  {
    id: "ellis", name: "ELLIS PhD Program", provider: "European Laboratory for Learning and Intelligent Systems", countries: ["EU"], field: "cs", fullyFunded: true, covers: [],
    url: "https://ellis.eu/phd-postdoc",
    note: { en: "One joint call for machine-learning labs across Europe, with co-supervision in two countries.", vi: "Một đợt tuyển chung cho các lab machine learning khắp châu Âu, đồng hướng dẫn ở hai nước." },
  },
  {
    id: "imprs-is", name: "IMPRS for Intelligent Systems", provider: "Max Planck Society · Univ. Stuttgart · Univ. Tübingen", countries: ["DE"], field: "cs", fullyFunded: true, covers: [],
    url: "https://imprs.is.mpg.de/",
    note: { en: "Max Planck graduate school for machine learning, computer vision, robotics and related areas.", vi: "Trường sau đại học của Max Planck về machine learning, computer vision, robotics và các lĩnh vực gần." },
  },
  {
    id: "cls", name: "Max Planck ETH Center for Learning Systems", provider: "Max Planck Society · ETH Zürich", countries: ["DE", "CH"], field: "cs", fullyFunded: true, covers: [],
    url: "https://learning-systems.org/",
    note: { en: "Co-supervised PhD between Max Planck institutes and ETH Zürich in learning systems.", vi: "PhD đồng hướng dẫn giữa các viện Max Planck và ETH Zürich về hệ thống học máy." },
  },
  {
    id: "mbzuai", name: "MBZUAI PhD scholarship", provider: "Mohamed bin Zayed University of Artificial Intelligence", countries: ["AE"], field: "cs", fullyFunded: true, covers: ["tuition", "housing", "insurance"],
    url: "https://mbzuai.ac.ae/",
    note: { en: "Graduate-level AI university in Abu Dhabi; admitted PhD students receive a full scholarship.", vi: "Đại học chuyên về AI ở Abu Dhabi; nghiên cứu sinh trúng tuyển được học bổng toàn phần." },
  },
  {
    id: "kaust", name: "KAUST Fellowship", provider: "King Abdullah University of Science and Technology", countries: ["SA"], field: "stem", fullyFunded: true, covers: ["tuition", "housing", "insurance", "travel"],
    url: "https://www.kaust.edu.sa/en/study/financial-aid",
    note: { en: "All admitted students receive the fellowship; strong in computer science and engineering.", vi: "Mọi sinh viên trúng tuyển đều nhận fellowship; mạnh về khoa học máy tính và kỹ thuật." },
  },
  {
    id: "ista", name: "ISTA Graduate School", provider: "Institute of Science and Technology Austria", countries: ["AT"], field: "stem", fullyFunded: true, covers: [],
    url: "https://ista.ac.at/en/education/",
    note: { en: "Interdisciplinary PhD with lab rotations in the first year; includes computer science.", vi: "PhD liên ngành, năm đầu luân chuyển qua các lab; có khoa học máy tính." },
  },
  {
    id: "oist", name: "OIST Graduate University PhD", provider: "Okinawa Institute of Science and Technology", countries: ["JP"], field: "stem", fullyFunded: true, covers: ["tuition"],
    url: "https://admissions.oist.jp/",
    note: { en: "English-language 5-year PhD in Okinawa with financial support for admitted students.", vi: "PhD 5 năm bằng tiếng Anh ở Okinawa, có hỗ trợ tài chính cho người trúng tuyển." },
  },
  {
    id: "singa", name: "A*STAR SINGA / graduate scholarships", provider: "Agency for Science, Technology and Research", countries: ["SG"], field: "stem", fullyFunded: true, covers: ["tuition"],
    url: "https://www.a-star.edu.sg/scholarships",
    note: { en: "PhD at Singapore universities with research at A*STAR institutes; science and engineering.", vi: "PhD tại các trường ở Singapore, nghiên cứu ở viện A*STAR; khoa học và kỹ thuật." },
  },
  {
    id: "msca", name: "Marie Skłodowska-Curie Doctoral Networks", provider: "European Commission", countries: ["EU"], field: "any", fullyFunded: true, covers: ["relocation", "family"],
    url: "https://marie-sklodowska-curie-actions.ec.europa.eu/actions/doctoral-networks",
    note: { en: "Paid doctoral positions in EU-funded networks; individual openings are posted on EURAXESS.", vi: "Vị trí nghiên cứu sinh có lương trong các mạng lưới do EU tài trợ; từng vị trí được đăng trên EURAXESS." },
  },
  {
    id: "daad", name: "DAAD Research Grants – Doctoral Programmes", provider: "German Academic Exchange Service (DAAD)", countries: ["DE"], field: "any", fullyFunded: true, covers: ["insurance", "travel"],
    url: "https://www.daad.de/en/study-and-research-in-germany/scholarships/",
    note: { en: "German government scholarships for doctoral study; DAAD Vietnam advises Vietnamese applicants (daad-vietnam.vn).", vi: "Học bổng Chính phủ Đức cho nghiên cứu sinh; DAAD Việt Nam tư vấn cho ứng viên Việt Nam (daad-vietnam.vn)." },
  },
  {
    id: "swiss", name: "Swiss Government Excellence Scholarships", provider: "Swiss Confederation (SERI)", countries: ["CH"], field: "any", fullyFunded: true, covers: ["tuition", "insurance"],
    url: "https://www.sbfi.admin.ch/sbfi/en/home/education/scholarships-and-grants/swiss-government-excellence-scholarships.html",
    note: { en: "For doctoral and postdoctoral research at Swiss universities; applied through the Swiss embassy.", vi: "Cho nghiên cứu sinh và postdoc tại các trường ở Thuỵ Sĩ; nộp qua Đại sứ quán Thuỵ Sĩ." },
  },
  {
    id: "eiffel", name: "Eiffel Excellence Scholarship", provider: "Campus France", countries: ["FR"], field: "any", fullyFunded: false, covers: ["travel", "insurance"],
    url: "https://www.campusfrance.org/en/eiffel-scholarship-program-of-excellence",
    note: { en: "French government scholarship for master's and PhD; French institutions apply on the candidate's behalf.", vi: "Học bổng Chính phủ Pháp cho thạc sĩ và tiến sĩ; trường ở Pháp nộp hồ sơ thay ứng viên." },
  },
  {
    id: "mext", name: "MEXT Scholarship (Research Students)", provider: "Japanese Government (MEXT)", countries: ["JP"], field: "any", fullyFunded: true, covers: ["tuition", "travel"],
    url: "https://www.studyinjapan.go.jp/en/smap-stopj-applications-research.html",
    note: { en: "Japanese government scholarship; apply via the Japanese embassy or a Japanese university.", vi: "Học bổng Chính phủ Nhật; nộp qua Đại sứ quán Nhật hoặc qua trường đại học Nhật." },
  },
  {
    id: "gks", name: "Global Korea Scholarship (Graduate)", provider: "Korean Government (NIIED)", countries: ["KR"], field: "any", fullyFunded: true, covers: ["tuition", "travel", "insurance"],
    url: "https://www.studyinkorea.go.kr/",
    note: { en: "Korean government scholarship for master's and PhD, usually with a Korean-language year first.", vi: "Học bổng Chính phủ Hàn cho thạc sĩ và tiến sĩ, thường có một năm học tiếng Hàn trước." },
  },
  {
    id: "csc", name: "Chinese Government Scholarship (CSC)", provider: "China Scholarship Council", countries: ["CN"], field: "any", fullyFunded: true, covers: ["tuition", "housing", "insurance"],
    url: "https://www.campuschina.org/",
    note: { en: "Chinese government scholarship; apply via the embassy or directly through a Chinese university.", vi: "Học bổng Chính phủ Trung Quốc; nộp qua Đại sứ quán hoặc trực tiếp qua trường." },
  },
  {
    id: "hkpfs", name: "Hong Kong PhD Fellowship Scheme", provider: "Research Grants Council of Hong Kong", countries: ["HK"], field: "any", fullyFunded: true, covers: ["travel"],
    url: "https://cerg1.ugc.edu.hk/hkpfs/index.html",
    note: { en: "Fellowship for PhD study at Hong Kong universities, with a conference and research travel allowance.", vi: "Học bổng PhD tại các trường ở Hồng Kông, kèm trợ cấp đi hội nghị và nghiên cứu." },
  },
  {
    id: "taiwan", name: "Taiwan Scholarship", provider: "Ministry of Education, Taiwan", countries: ["TW"], field: "any", fullyFunded: true, covers: ["tuition"],
    url: "https://taiwanscholarship.moe.gov.tw/",
    note: { en: "Taiwanese government scholarship for degree study; applied through the Taipei office in Vietnam.", vi: "Học bổng Chính phủ Đài Loan cho chương trình cấp bằng; nộp qua Văn phòng Kinh tế Văn hoá Đài Bắc tại Việt Nam." },
  },
  {
    id: "rtp", name: "Research Training Program (RTP)", provider: "Australian Government, via universities", countries: ["AU"], field: "any", fullyFunded: true, covers: ["tuition"],
    url: "https://www.studyaustralia.gov.au/en/plan-your-studies/scholarships",
    note: { en: "Awarded by each Australian university to research students; apply with your PhD application.", vi: "Do từng trường ở Úc cấp cho nghiên cứu sinh; nộp cùng hồ sơ PhD." },
  },
  {
    id: "fulbright", name: "Fulbright Foreign Student Program", provider: "U.S. Department of State", countries: ["US"], field: "any", fullyFunded: true, covers: ["tuition", "travel", "insurance"],
    url: "https://foreign.fulbrightonline.org/",
    note: { en: "U.S. government scholarship for graduate study; applied through the Fulbright office in Vietnam.", vi: "Học bổng Chính phủ Mỹ cho sau đại học; nộp qua văn phòng Fulbright tại Việt Nam." },
  },
  {
    id: "vinif", name: "VinIF PhD scholarship", provider: "Vingroup Innovation Foundation", countries: ["VN"], field: "any", fullyFunded: false, covers: [],
    url: "https://vinif.org/",
    note: { en: "Scholarships for PhD students at Vietnamese universities and institutes.", vi: "Học bổng cho nghiên cứu sinh tại các trường, viện ở Việt Nam." },
  },
];

const CS = /\b(computer|computing|comput|ai|artificial|machine|deep|learning|vision|robot|nlp|language model|llm|data|software|algorithm|informatics|cyber|security|graphics|neural|signal|image|imaging|khoa học máy tính|trí tuệ nhân tạo|học máy)/i;
const STEM = /\b(physics|chemistry|chemical|biology|bio|math|mathematics|engineering|materials|neuro|earth|climate|energy|statistics|medical|medicine|vật lý|hoá|sinh học|toán|kỹ thuật)/i;

export function topicField(topic: string): ProgrammeField {
  if (CS.test(topic)) return "cs";
  if (STEM.test(topic)) return "stem";
  return "any";
}

const EU_COUNTRIES = new Set(["AT", "BE", "BG", "HR", "CY", "CZ", "DK", "EE", "FI", "FR", "DE", "GR", "HU", "IE", "IT", "LV", "LT", "LU", "MT", "NL", "PL", "PT", "RO", "SK", "SI", "ES", "SE", "NO", "CH", "IS"]);

/** Programmes that fit the topic and (optional) country, most specific first. */
export function matchProgrammes(topic: string, country: string | null): Programme[] {
  const field = topicField(topic);
  const allowed: ProgrammeField[] = field === "cs" ? ["cs", "stem", "any"] : field === "stem" ? ["stem", "any"] : ["any", "stem"];
  return PROGRAMMES.filter((p) => allowed.includes(p.field))
    .filter((p) => !country || p.countries.includes(country) || (p.countries.includes("EU") && EU_COUNTRIES.has(country)))
    .sort((a, b) => allowed.indexOf(a.field) - allowed.indexOf(b.field));
}
