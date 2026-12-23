export const modes = [
  "Open market search",
  "New suppliers only",
  "Benchmark my supplier",
] as const;
type Entry = { name: string; aliases: string[]; domain: string };
export type Preferences = { mode: (typeof modes)[number]; entries: Entry[] };
type Fields = {
  supplier_search?: string | null;
  supplier_list?: string | null;
};
const words = (s: string) =>
  s
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
const compact = (s: string) => words(s).replaceAll(" ", "");
const identity = (s: string) =>
  compact(
    words(s).replace(
      /(?:^| )(?:(?:incorporated|corporation|company|limited|inc|corp|co|ltd|llc|llp|plc|gmbh|pvt|pty|sarl|bv|l l c)(?: |$))+$/,
      "",
    ),
  );
function domain(s: string) {
  if (!s || /[\s@?#\\]/.test(s)) return "";
  const u = URL.parse(/^https?:\/\//i.test(s) ? s : "https://" + s);
  const host = u?.hostname.replace(/^www\./, "").replace(/\.$/, "") || "";
  return u &&
    !u.username &&
    !u.password &&
    !u.port &&
    /^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/i.test(host) &&
    !/^(co|com|org|net)\.[a-z]{2}$/.test(host)
    ? host
    : "";
}
export function preferences(b: Fields): Preferences | null {
  const raw = b.supplier_list ?? "";
  const mode = modes.find((m) => m === (b.supplier_search || modes[0]));
  if (!mode || typeof raw !== "string" || raw.length > 4000) return null;
  const entries: Entry[] = [];
  const seen = new Set<string>();
  for (const line of raw.split(/\r?\n/).filter((x) => x.trim())) {
    const parts = line.split("|").map((x) => x.trim());
    const [name, site = "", other = ""] = parts;
    const aliases = other ? other.split(";").map((x) => x.trim()) : [];
    const host = domain(site);
    if (
      parts.length > 3 ||
      aliases.length > 5 ||
      (site && !host) ||
      (host && seen.has(host))
    )
      return null;
    if (host) seen.add(host);
    for (const value of [name, ...aliases]) {
      const id = identity(value);
      if (
        id.length < 2 ||
        value.length > 120 ||
        /[@\/\\:;\x00-\x1f\u202a-\u202e\u2066-\u2069]/u.test(value) ||
        seen.has(id)
      )
        return null;
      seen.add(id);
    }
    entries.push({ name, domain: host, aliases });
  }
  if (
    mode === modes[0]
      ? entries.length
      : mode === modes[2]
        ? entries.length !== 1
        : !entries.length || entries.length > 25
  )
    return null;
  return { mode, entries };
}
export function summary(p: Preferences) {
  return p.mode === modes[1]
    ? p.entries.length +
        " customer-specified " +
        (p.entries.length === 1 ? "supplier was" : "suppliers were") +
        " excluded from consideration."
    : p.mode === modes[2]
      ? "Compare the named supplier with independently sourced alternatives."
      : "";
}
function near(a: string, b: string) {
  if (Math.min(a.length, b.length) < 5) return false;
  if (a.includes(b) || b.includes(a)) return true;
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  return (
    a.slice(i + 1) === b.slice(i + 1) ||
    a.slice(i) === b.slice(i + 1) ||
    b.slice(i) === a.slice(i + 1)
  );
}
export function matchSupplier(e: Entry, name: string, url: string) {
  const host = domain(url.split(/[?#]/, 1)[0]),
    n = identity(name);
  if (e.domain && (host === e.domain || host.endsWith("." + e.domain)))
    return "match";
  if (host && e.domain.endsWith("." + host)) return "review";
  const ids = [e.name, ...e.aliases].map(identity);
  if (ids.includes(n)) return "match";
  const labels = host.split(".").slice(0, -1).map(compact);
  return ids.some(
    (id) =>
      labels.includes(id) || near(id, n) || labels.some((l) => near(id, l)),
  )
    ? "review"
    : "clear";
}
export function mentions(p: Preferences | undefined, text: string) {
  if (!p?.entries.length) return false;
  const flat = compact(text),
    spaced = " " + words(text) + " ";
  return p.entries.some(
    (e) =>
      (e.domain && flat.includes(compact(e.domain))) ||
      [e.name, ...e.aliases].some((s) => {
        const id = identity(s);
        return id.length >= 5
          ? flat.includes(id)
          : spaced.includes(" " + words(s) + " ") ||
              spaced.includes(" " + id + " ");
      }),
  );
}
export function screen(
  p: Preferences | undefined,
  name: string,
  url: string,
  note = "",
) {
  if (!p || p.mode !== modes[1]) return "clear";
  const results = p.entries.map((e) => matchSupplier(e, name, url));
  if (results.includes("match")) return "match";
  return results.includes("review") || mentions(p, [name, url, note].join(" "))
    ? "review"
    : "clear";
}
export function publishable(p: Preferences, text: string) {
  if (p.mode === modes[0]) return true;
  if (p.mode === modes[2]) {
    const urls = text.match(/https:\/\/[^\s<>"]+/gi) ?? [];
    const sites = new Set(urls.map(domain).filter(Boolean));
    return mentions(p, text) && /\bbenchmark\b/i.test(text) && sites.size >= 2;
  }
  return (
    !mentions(p, text) &&
    !(text.match(/https?:\/\/[^\s<>"]+/gi) ?? []).some(
      (url) => screen(p, "", url) !== "clear",
    )
  );
}
