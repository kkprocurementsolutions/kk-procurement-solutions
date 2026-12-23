import { reportBrief } from "./report-brief.ts";
import { createHash } from "node:crypto";
import { preferences, modes, screen, matchSupplier } from "./preferences.ts";
import { rescore } from "./supplier-scorecard.ts";
import { compose, copyFields, type ReportInput } from "./report-copy.ts";

const stringMap = (x: unknown): x is Record<string, string> =>
  !!x && typeof x === "object" && !Array.isArray(x) && Object.values(x).every(v => typeof v === "string");
const clean = (s:string) => !!s.trim() && !/[\x00-\x1f\u007f\u202a-\u202e\u2066-\u2069]|https?:|www\.|@|\$|evaluation copy|internal only/i.test(s);
const terms = ["build","material","process","quality","site","output","exception"];

// Reviewed evidence only. Scores, scope and exclusions are never supplied by the PDF client.
export function prepareEnhanced(raw:string, orderId:string, paid:Record<string,string>, actor:string) {
  if (!raw || raw.length > 60000) return null;
  let packet;
  try { packet = JSON.parse(raw); } catch { return null; }
  if (packet?.format !== "kk-discovery-v1" || packet.orderId !== orderId ||
      !Array.isArray(packet.sources) || packet.sources.length > 20 ||
      !stringMap(packet.copy) || !packet.copy.commercialDate) return null;
  const pref = preferences(paid);
  const {brief} = reportBrief(paid, paid.approved_scope);
  if (!pref || !brief) return null;
  const ids = new Set<string>(), sites = new Set<string>(), names = new Set<string>();
  const evidence: Parameters<typeof rescore>[0] = [];
  const at = new Date().toISOString();
  for (const row of packet.sources) {
    if (!row || typeof row !== "object") return null;
    const {id,name,url,date,evidence:excerpt,quotes} = row;
    if (![id,name,url,date,excerpt].every(s=>typeof s==="string") || !stringMap(quotes) ||
        !/^[a-z0-9_-]{1,32}$/i.test(id) || ids.has(id) || !clean(name) || name.length>90 ||
        names.has(name.toLowerCase()) || excerpt.length>3000 || !excerpt.trim() ||
        !/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(Date.parse(date)) ||
        new Date(date).toISOString().slice(0,10)!==date || date>at.slice(0,10) ||
        !/^https:\/\/[a-z0-9.-]+\.[a-z]{2,}(?:\/[\w./-]*)?$/i.test(url) || url.length>300) return null;
    const parsed = URL.parse(url);
    if (!parsed || sites.has(parsed.href) || screen(pref,name,url,excerpt)!=="clear" ||
        terms.some(k=>!Object.hasOwn(quotes,k) || (quotes[k] && (!quotes[k].trim() || !excerpt.includes(quotes[k]))))) return null;
    ids.add(id); sites.add(parsed.href); names.add(name.toLowerCase());
    evidence.push({id,name,url,date,evidence:excerpt,quotes:quotes as typeof evidence[number]["quotes"]});
  }
  const rows = rescore(evidence).map(r=>({...r,score:r.suitability ?? 0,risk:r.rating}));
  const leads = rows.filter(r=>r.decision==="Shortlist");
  if (!leads.length || leads.length>3 || leads.length===rows.length) return null;
  if (pref.mode===modes[2] && rows.filter(r=>matchSupplier(pref.entries[0],r.name,r.url)==="match").length!==1) return null;
  const basis = createHash("sha256").update(JSON.stringify([orderId,paid.approved_scope,brief,rows,pref])).digest("hex");
  const input:ReportInput={basis,brief,rows,preferences:pref};
  if (Object.keys(packet.copy).length !== copyFields(input,true).length) return null;
  const report = compose(input,packet.copy,1,actor,at);
  return report ? {input,report} : null;
}
