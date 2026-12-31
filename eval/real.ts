/**
 * Reads real fare rules that travelers and writers put online, and compares each fact with what a person read in the same text.
 * The texts belong to others, so they are not in this repository: this script downloads them into the data folder.
 *   npm run eval:real
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { show } from "../src/engine/money.ts";
import { amounts, type Condition, readRules, type When } from "../src/engine/read.ts";

type Facts = Partial<Record<"before" | "after" | "noshow" | "together" | "min" | "max" | "season" | "blackout" | "days" | "lower" | "infant", string>>;
type Text = { id: string; what: string; url: string; from: RegExp; to?: RegExp; facts: Facts };
const ask = (n: number, kind: "questions" | "answers" = "questions") => `https://api.stackexchange.com/2.3/${kind}/${n}?site=travel&filter=withbody`;
/** "silent" means the text says nothing about it, and saying something would be a mistake. */
export const texts: Text[] = [
  { id: "7631", what: "Emirates", url: ask(7631), from: /^CHANGES/m, to: /If I change my/, facts: { before: "EUR 75.00", after: "EUR 75.00", noshow: "silent" } },
  { id: "59359", what: "Jet Airways", url: ask(59359), from: /^CANCELLATIONS/m, facts: { before: "silent", after: "silent", noshow: "AED 400.00", together: "add" } },
  { id: "110425", what: "EgyptAir, Entebbe to Dammam", url: ask(110425), from: /^CANCELLATIONS/m, to: /In this fare rule/, facts: { before: "silent", after: "silent", noshow: "silent" } },
  { id: "126922", what: "LOT", url: ask(126922), from: /^\s*CHANGES\s*$/m, to: /I would want/, facts: { before: "EUR 65.00", after: "EUR 65.00", noshow: "no", lower: "no" } },
  { id: "139670", what: "American", url: ask(139670), from: /\*\*?REISSUES/, to: /Does is make/, facts: { before: "silent", after: "USD 275.00", noshow: "silent" } },
  { id: "153143", what: "United States to the Middle East", url: ask(153143), from: /^CHANGES/m, to: /Do I need/, facts: { before: "USD 150.00", after: "no", noshow: "silent" } },
  { id: "203213", what: "Delta, transatlantic", url: ask(203213), from: /^Voluntary Changes/m, facts: { before: "free", after: "free", min: "3 day, 24 hour, first Sunday", max: "12 month", season: "05-27 to 08-13", days: "out 4,5,6; back 0,1,6", noshow: "silent" } },
  { id: "airchina", what: "Air China, Paris to Hong Kong", url: "https://maphappy.org/2012/04/how-to-read-your-plane-ticket-like-a-travel-agent/", from: /RULE APPLICATION AND OTHER/, to: /Popular Posts/, facts: { before: "CNY 800.00", after: "CNY 800.00", noshow: "silent", min: "none", max: "12 month", season: "01-01 to 06-25, 11-01 to 12-10", blackout: "none", days: "none", lower: "lost", infant: "free" } },
  { id: "turkish", what: "Turkish, Warsaw to Kuala Lumpur", url: "http://web.mit.edu/mherdeg/www/fares/JN1BX/JN1BX-fare.html", from: /RULE APPLICATION AND OTHER/, facts: { before: "EUR 50.00", after: "EUR 50.00", noshow: "EUR 100.00", min: "none", max: "12 month", season: "none", blackout: "none", days: "none", lower: "no", infant: "free" } },
];
const fee = (c: Extract<Condition, { kind: "change" | "noshow" }> | undefined) => (!c ? "silent" : !c.allowed ? "no" : c.fees.length ? show(c.fees[0].amount, c.fees[0].currency) : "free");
export function facts(text: string): Required<Facts> {
  const cs = readRules(text).conditions, one = <K extends Condition["kind"]>(k: K) => cs.filter((c): c is Extract<Condition, { kind: K }> => c.kind === k), none = (of: string) => cs.some((c) => c.kind === "none" && c.of === of);
  const change = (w: When) => fee(one("change").find((c) => c.when === w) ?? one("change").find((c) => c.when === "any"));
  const ranges = (k: "season" | "blackout") => (none(k) ? "none" : one(k).flatMap((c) => c.ranges.map((r) => `${r.from} to ${r.to}`)).join(", ") || "silent");
  const low = one("lower").map((c) => c.result);
  return {
    before: change("before"), after: change("after"), noshow: fee(one("noshow")[0]), together: one("noshow-with")[0]?.how ?? "silent",
    min: none("min") ? "none" : one("min")[0]?.stay.map((s) => (s.unit === "weekday" ? `first ${["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][s.n]}` : `${s.n} ${s.unit}`)).join(", ") ?? "silent",
    max: none("max") ? "none" : one("max").map((c) => `${c.stay.n} ${c.stay.unit}`)[0] ?? "silent",
    season: ranges("season"), blackout: ranges("blackout"), days: none("days") ? "none" : one("days").map((c) => `${c.way} ${c.days.join(",")}`).join("; ") || "silent",
    lower: low.includes("lost") ? "lost" : low[0] ?? "silent", infant: one("child").some((c) => c.who === "infant" && c.free) ? "free" : "silent",
  };
}
/** The quick way: the first amount after the word "changes" is the fee, before and after departure. */
export function quick(text: string): Facts {
  const at = text.search(/CHANGES/), m = at < 0 ? undefined : amounts(text.slice(at))[0], f = m ? show(m.amount, m.currency) : "silent";
  return { before: f, after: f };
}
const strip = (h: string) => h.replace(/<(script|style)[^>]*>[\s\S]*?<\/\1>/gi, "").replace(/<(br|\/p|\/li|\/h\d|\/tr|\/div)[^>]*>/gi, "\n").replace(/<[^>]+>/g, "").replace(/&nbsp;|&#160;/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&");
export async function textOf(t: Text, dir: string) {
  const file = join(dir, `${t.id}.txt`);
  if (!existsSync(file)) {
    const r = await fetch(t.url, { headers: { "user-agent": "fare-rule-test/1.0" } });
    if (!r.ok) throw new Error(`${t.url} answered ${r.status}`);
    const body = t.url.includes("stackexchange") ? ((await r.json()) as { items: { body: string }[] }).items[0].body : await r.text();
    mkdirSync(dir, { recursive: true }); writeFileSync(file, strip(body).replace(/\(\*[^)]*\)[ \t]*(?=\n)/g, "")); await new Promise((ok) => setTimeout(ok, 1000));
  }
  const all = readFileSync(file, "utf8"), from = all.slice(Math.max(0, all.search(t.from))), end = t.to ? from.search(t.to) : -1;
  return end > 0 ? from.slice(0, end) : from;
}
if (process.argv[1]?.endsWith("real.ts")) {
  let of = 0, ours = 0, fees = 0, oursFees = 0, simple = 0;
  for (const t of texts) {
    const text = await textOf(t, join(process.env.DATA_DIR ?? "data", "rule-texts")), got = facts(text), q = quick(text);
    for (const [k, want] of Object.entries(t.facts) as [keyof Facts, string][]) {
      of++; if (got[k] === want) ours++; else console.log(`${t.what}, ${k}: read "${got[k]}", a person reads "${want}"`);
      if (k === "before" || k === "after") { fees++; if (got[k] === want) oursFees++; if (q[k] === want) simple++; }
    }
  }
  console.log(`${texts.length} real texts. ${ours} of ${of} facts right. Change fee before and after departure: ${oursFees} of ${fees} right, against ${simple} of ${fees} for the first amount after "changes".`);
}
