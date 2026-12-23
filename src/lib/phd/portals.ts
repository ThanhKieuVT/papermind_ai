/** Search links to PhD job portals. The app only opens each site's own search; it never copies listings. */
export interface PortalLink {
  name: string;
  url: string;
  note: "eu" | "uk" | "nl" | "global" | "web";
}

const q = encodeURIComponent;
const plus = (s: string) => s.trim().split(/\s+/).map(encodeURIComponent).join("+");

export function portalLinks(topic: string, countryName: string | null, countryCode: string | null = null): PortalLink[] {
  const t = topic.trim();
  const where = countryName ? ` ${countryName}` : "";
  const google = (site: string | null) =>
    `https://www.google.com/search?q=${q(`${site ? `site:${site} ` : ""}PhD position "${t}"${where}`)}`;
  const academicTransfer: PortalLink = {
    name: "AcademicTransfer",
    url: `https://www.academictransfer.com/en/jobs/?q=${q(`PhD ${t}`)}`,
    note: "nl",
  };
  const links: PortalLink[] = [
    { name: "EURAXESS", url: `https://euraxess.ec.europa.eu/jobs/search?keywords=${q(`${t}${where}`)}`, note: "eu" },
    { name: "FindAPhD", url: `https://www.findaphd.com/phds/?Keywords=${plus(`${t}${where}`)}`, note: "global" },
    { name: "jobs.ac.uk", url: `https://www.jobs.ac.uk/search/?keywords=${plus(`PhD ${t}`)}`, note: "uk" },
    { name: "Nature Careers", url: `https://www.nature.com/naturecareers/jobs/?keywords=${plus(`PhD ${t}${where}`)}`, note: "global" },
    { name: "Academic Positions", url: google("academicpositions.com"), note: "global" },
    { name: "ScholarshipDb", url: google("scholarshipdb.net"), note: "global" },
    { name: "LinkedIn", url: `https://www.linkedin.com/jobs/search/?keywords=${q(`PhD ${t}`)}${countryName ? `&location=${q(countryName)}` : ""}`, note: "global" },
    { name: "Google", url: google(null), note: "web" },
  ];
  // Dutch universities post almost every PhD vacancy on AcademicTransfer.
  if (countryCode === "NL") return [academicTransfer, ...links];
  links.splice(2, 0, academicTransfer);
  return links;
}

/** Countries most PhD applicants from Vietnam look at, as ISO 3166 codes. */
export const PHD_COUNTRIES = [
  "US", "GB", "DE", "NL", "FR", "CH", "SE", "DK", "FI", "NO", "BE", "AT", "IT", "ES", "IE",
  "CA", "AU", "NZ", "SG", "JP", "KR", "TW", "HK", "CN", "VN",
];
