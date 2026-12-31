import { addDays, addMonths, type Day, daysBetween, inRange, pretty, weekday, weekdays } from "./days.ts";
import { convert, type Money, show } from "./money.ts";
import type { Condition, Stay } from "./read.ts";

export type Tax = { code: string; amount: number };
export type Kind = "adult" | "child" | "infant";
export type Group = { kind: Kind; count: number; fare: number; taxes: Tax[]; /** Partly used tickets: what the flown part was worth, and its taxes. */ flownFare?: number; flownTaxes?: Tax[] };
export type Ticket = { currency: string; issued: Day; out: Day; back: Day | null; flown: boolean; noShow: boolean; groups: Group[] };
/** One fare rule. A ticket can have one for the way out and another for the way back. */
export type RuleSet = { way: "both" | "out" | "back"; conditions: Condition[] };
export type Option = {
  out: Day; back: Day | null; fare: "same" | "other";
  /** What the new fare covers: the whole journey, or only the part not flown yet. */
  covers: "whole" | "rest";
  groups: { fare: number; taxes: Tax[] }[];
  /** The other fare's own rule, read and confirmed, or the name of the person who checked it. */
  rules?: Condition[]; checkedBy?: string;
};
export type Answers = Record<string, string>;
export type Extra = { today: Day; agencyFee: number; answers: Answers };
export type Block = { why: string; quote: string };
export type Ask = { key: string; why: string; quote?: string; choices: { value: string; label: string }[]; /** A number is wanted: an exchange rate or a percentage. */ number?: "rate" | "percent" };
export type Step = { what: "fare" | "tax" | "fee" | "noshow" | "agency" | "credit"; label: string; how: string; amount: number };
export type GroupPrice = { kind: Kind; count: number; steps: Step[]; each: number };
export type Price = { state: "ok" | "ask" | "stop"; stops: Block[]; asks: Ask[]; notes: string[]; groups: GroupPrice[]; total: number; back: number };

type Of<K extends Condition["kind"]> = Extract<Condition, { kind: K }>;
const all = <K extends Condition["kind"]>(cs: Condition[], k: K) => cs.filter((c): c is Of<K> => c.kind === k);
const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;

/** The first day a minimum stay allows, counted from a departure or arrival day. */
export function earliest(s: Stay, from: Day): Day {
  if (s.unit === "weekday") { const gap = (s.n - weekday(from) + 7) % 7; return addDays(from, gap || 7); }
  return s.unit === "month" ? addMonths(from, s.n) : addDays(from, s.unit === "hour" ? Math.ceil(s.n / 24) : s.n);
}
export const latest = (s: Stay, from: Day): Day => (s.unit === "month" ? addMonths(from, s.n) : addDays(from, s.unit === "hour" ? Math.floor(s.n / 24) : s.n));

/** Stay, season, blackout, day of the week and travel dates. `out` and `back` say which flights this rule covers. */
export function checkDates(cs: Condition[], out: Day, back: Day | null, scope: "both" | "out" | "back", key: string, answers: Answers, flown: boolean) {
  const stops: Block[] = [], asks: Ask[] = [];
  const yes = (k: string, why: string, quote: string, stop: string) => {
    const a = answers[k];
    if (a === "no") stops.push({ why: stop, quote });
    else if (a !== "yes") asks.push({ key: k, why, quote, choices: [{ value: "yes", label: "It is allowed" }, { value: "no", label: "It is not allowed" }] });
  };
  if (back) {
    for (const c of all(cs, "min")) {
      const late = c.stay.map((s) => ({ first: earliest(s, out), sure: s.from === "departure" }));
      const bad = late.filter((x) => back < x.first), first = late.map((x) => x.first).sort();
      if (bad.length === late.length) stops.push({ why: `Too early. The return can start on ${pretty(first[0])} at the soonest.`, quote: c.quote });
      else if (bad.length) yes(`${key}min`, `The rule has ${late.length} parts, and ${pretty(back)} breaks ${bad.length === 1 ? "one" : "some"} of them. Do they all have to hold?`, c.quote, `Too early for one part of the minimum stay, which starts on ${pretty(first.at(-1)!)}.`);
      // Counted from arrival, and the flight may land a day later than it left.
      else if (c.stay.some((s) => s.from === "arrival" && back < earliest(s, addDays(out, 1)))) yes(`${key}min`, "The stay counts from the day of arrival. If the flight landed the day after it left, this return is a day too early. Is the date still allowed?", c.quote, "Too early, counted from the day of arrival.");
    }
    for (const c of all(cs, "max")) {
      const last = latest(c.stay, out);
      if (back > last) stops.push({ why: `Too late. The return must start by ${pretty(last)}.`, quote: c.quote });
    }
  }
  const legs = [...(scope !== "back" && !flown ? [["out", out] as const] : []), ...(back && scope !== "out" ? [["back", back] as const] : [])];
  const word = { out: "way out", back: "return" };
  for (const c of cs) {
    if (c.kind !== "season" && c.kind !== "blackout" && c.kind !== "days") continue;
    for (const [leg, day] of legs) {
      if (c.way !== "both" && c.way !== "unsaid" && c.way !== leg) continue;
      const breaks = c.kind === "days" ? !c.days.includes(weekday(day)) : c.kind === "blackout" ? c.ranges.some((r) => inRange(day, r)) : !c.ranges.some((r) => inRange(day, r));
      if (!breaks) continue;
      const why = c.kind === "days" ? `The ${word[leg]} is on a ${name(weekday(day))}. This fare allows ${c.days.map(name).join(", ")}.` : c.kind === "blackout" ? `The ${word[leg]} on ${pretty(day)} falls in a blackout.` : `The ${word[leg]} on ${pretty(day)} is outside this fare's season.`;
      // Two "season" sentences, one for each way, are common. When the text names no way, a person decides.
      if (c.way === "unsaid" && back) yes(`${key}${c.kind}-${leg}`, `${why} The text doesn't say which flight it means. Is the date allowed?`, c.quote, why);
      else stops.push({ why, quote: c.quote });
    }
  }
  for (const c of all(cs, "travel")) {
    if (c.from && out < c.from && !flown) stops.push({ why: `Travel can start on ${pretty(c.from)} at the soonest.`, quote: c.quote });
    if (c.until && (back ?? out) > c.until) stops.push({ why: `Travel must be over by ${pretty(c.until)}.`, quote: c.quote });
  }
  return { stops, asks };
}
const name = (d: number) => ({ SUN: "Sunday", MON: "Monday", TUE: "Tuesday", WED: "Wednesday", THU: "Thursday", FRI: "Friday", SAT: "Saturday" })[weekdays[d]]!;

export function price(t: Ticket, sets: RuleSet[], o: Option, x: Extra): Price {
  const stops: Block[] = [], asks: Ask[] = [], notes: string[] = [], a = x.answers, cur = t.currency;
  const ask = (q: Ask) => { if (!asks.some((y) => y.key === q.key)) asks.push(q); };
  const movedOut = o.out !== t.out, movedBack = o.back !== t.back;
  const done = (groups: GroupPrice[] = [], total = 0, back = 0): Price => ({ state: stops.length ? "stop" : asks.length ? "ask" : "ok", stops, asks: stops.length ? [] : asks, notes, ...(stops.length || asks.length ? { groups: [], total: 0, back: 0 } : { groups, total, back }) });

  if (t.flown && movedOut) stops.push({ why: "The way out was already flown, so its date can't change.", quote: "" });
  if (!movedOut && !movedBack) stops.push({ why: "These are the dates already on the ticket.", quote: "" });
  if (o.back && o.back < o.out) stops.push({ why: "The return is before the way out.", quote: "" });
  if ((t.flown ? o.back ?? o.out : o.out) < x.today) stops.push({ why: "This date has passed.", quote: "" });
  if (stops.length) return done();

  // The fare already on the ticket keeps its own date rules. Another fare brings its own.
  if (o.fare === "same") for (const [i, s] of sets.entries()) { const r = checkDates(s.conditions, o.out, o.back, s.way, `d${i}-${o.out}-${o.back}-`, a, t.flown); stops.push(...r.stops.filter((b) => !stops.some((y) => y.quote === b.quote && y.why === b.why))); r.asks.forEach(ask); }
  else if (o.rules) { const r = checkDates(o.rules, o.out, o.back, "both", `n-${o.out}-${o.back}-`, a, t.flown); stops.push(...r.stops); r.asks.forEach(ask); }
  else if (!o.checkedBy) ask({ key: "own-rules", why: "This date uses another fare. Paste that fare's rule, or sign that you checked its stay, season and days.", choices: [] });
  if (o.fare === "same" && movedOut) for (const s of sets) for (const c of all(s.conditions, "advance")) if (daysBetween(x.today, o.out) < c.days) ask(yesNo(`advance-${o.out}`, `The new way out is ${plural(daysBetween(x.today, o.out), "day")} away. This fare asks for ${plural(c.days, "day")} between buying and flying. Does that count for a change?`, c.quote, "It doesn't count", "It counts"));
  if (a[`advance-${o.out}`] === "yes") { stops.push({ why: "Too close to departure for this fare.", quote: "" }); }
  if (a[`advance-${o.out}`] === "no") asks.splice(0, asks.length, ...asks.filter((q) => q.key !== `advance-${o.out}`));

  // How long the ticket itself lives: a year from issue to start, or a year from the first flight to finish.
  const life = sets.flatMap((s) => all(s.conditions, "validity")), n = life.length ? Math.min(...life.map((c) => c.months)) : 12, end = addMonths(t.flown ? t.out : t.issued, n), mark = t.flown ? o.back ?? o.out : o.out;
  if (mark > end) {
    const why = t.flown ? `Travel must end by ${pretty(end)}, ${n} months after the first flight.` : `Travel must start by ${pretty(end)}, ${n} months after the ticket was issued.`;
    if (life.length) stops.push({ why, quote: life[0].quote });
    else if (a.validity === "no") stops.push({ why, quote: "" });
    else if (a.validity !== "yes") ask({ key: "validity", why: `${why} That is the usual life of a ticket, but this rule text doesn't say. Is the ticket still good on that date?`, choices: [{ value: "yes", label: "Still good" }, { value: "no", label: "No longer good" }] });
  }

  // Every flight that moves needs a rule. Without one there is no fee to charge and nothing to check, so there is no price.
  const holds = (w: "out" | "back") => sets.some((s) => s.way === "both" || s.way === w);
  if (!sets.length) ask({ key: "rule", why: "Paste the fare rule of this ticket. Without it there is no fee and nothing to check.", choices: [] });
  else for (const [moved, w, word] of [[movedOut, "out", "way out"], [movedBack, "back", "return"]] as const) if (moved && !holds(w)) ask({ key: `rule-${w}`, why: `The ${word} moves, and none of the pasted rules covers it. Paste the rule of that fare.`, choices: [] });

  // The change fee, for each fare whose flight moves.
  const now = t.flown ? "after" : "before", touched = sets.map((s, i) => ({ ...s, i })).filter((s) => s.way === "both" ? movedOut || movedBack : s.way === "out" ? movedOut : movedBack);
  const inTicket = (m: Money[], where: string): number | null => {
    if (!m.length) return 0;
    const own = m.find((y) => y.currency === cur);
    if (own) return own.amount;
    const rated = m.find((y) => +a[`rate-${y.currency}`] > 0);
    if (rated) return convert(rated, cur, +a[`rate-${rated.currency}`]);
    ask({ key: `rate-${m[0].currency}`, why: `The ${where} is in ${m[0].currency} and the ticket is in ${cur}. How much ${cur} is 1 ${m[0].currency}, at the rate your reservation system uses?`, choices: [], number: "rate" });
    return null;
  };
  const fees: { amount: number; quote: string; text: string }[] = [];
  for (const s of touched) {
    const cs = all(s.conditions, "change"), exact = cs.filter((c) => c.when === now), use = exact.length ? exact : cs.filter((c) => c.when === "any"), k = `s${s.i}`;
    const shut = use.find((c) => !c.allowed);
    if (shut && use.every((c) => !c.allowed)) { stops.push({ why: t.flown ? "This fare can't be changed after the first flight." : "This fare can't be changed.", quote: shut.quote }); continue; }
    if (!use.length) { ask({ key: `fee-${k}`, why: `The text gives no change fee for a ticket ${t.flown ? "already in use" : "not used yet"}. Find it in the rule, or ask the consolidator, and add it.`, choices: [] }); continue; }
    const kinds = [...new Map(use.map((c) => [JSON.stringify([c.allowed, c.fees]), c])).values()];
    const pick = kinds.length === 1 ? kinds[0] : kinds[+a[`which-${k}`]];
    if (!pick) { ask({ key: `which-${k}`, why: "The text gives more than one change fee. Which one is right for this ticket?", quote: kinds.map((c) => c.quote).join("\n"), choices: kinds.map((c, i) => ({ value: String(i), label: !c.allowed ? "No changes allowed" : c.fees.length ? c.fees.map((m) => show(m.amount, m.currency)).join(" or ") : "Free" })) }); continue; }
    if (!pick.allowed) { stops.push({ why: "This fare can't be changed.", quote: pick.quote }); continue; }
    const one = inTicket(pick.fees, "change fee");
    if (one === null) continue;
    const twice = pick.per === "direction" && s.way === "both" && movedOut && movedBack;
    fees.push({ amount: twice ? one * 2 : one, quote: pick.quote, text: twice ? `${show(one, cur)} for each direction, both changed` : pick.fees.length ? "From the fare rule" : "Changes are free under the fare rule" });
  }
  let fee = fees[0]?.amount ?? 0, feeText = fees[0]?.text ?? "";
  if (fees.length > 1) {
    const top = Math.max(...fees.map((f) => f.amount)), sum = fees.reduce((p, f) => p + f.amount, 0), highest = touched.some((s) => all(s.conditions, "highest").length);
    if (highest || a.combine === "highest" || top === sum) { fee = top; feeText = "The highest fee of the fares that change"; }
    else if (a.combine === "sum") { fee = sum; feeText = "The fees of both fares together"; }
    else ask({ key: "combine", why: "Two fares change and the text doesn't say how their fees go together.", choices: [{ value: "highest", label: `Only the highest: ${show(top, cur)}` }, { value: "sum", label: `Both: ${show(sum, cur)}` }] });
  }

  // No-show.
  let extra = 0, extraText = "";
  if (t.noShow) {
    const cs = touched.flatMap((s) => all(s.conditions, "noshow")).filter((c) => c.when === "any" || c.when === now), no = cs.find((c) => !c.allowed);
    if (no) stops.push({ why: "The passenger didn't show up, and this fare can't be changed after that.", quote: no.quote });
    else if (!cs.length) { if (a.noshow === "no") stops.push({ why: "The fare can't be changed after a no-show.", quote: "" }); else if (a.noshow !== "none") ask({ key: "noshow", why: "The passenger didn't show up, and the text says nothing about that. Ask the consolidator. If there is a fee, add it to the conditions.", choices: [{ value: "none", label: "No extra fee" }, { value: "no", label: "Changes not allowed" }] }); }
    else {
      const amounts = cs.map((c) => inTicket(c.fees, "no-show fee"));
      if (amounts.every((m) => m !== null)) {
        const ns = Math.max(...(amounts as number[])), said = touched.flatMap((s) => all(s.conditions, "noshow-with")), how = said.length && said.every((c) => c.how === said[0].how) ? said[0].how : a["noshow-with"];
        if (how === "add") { extra = ns; extraText = "On top of the change fee"; }
        else if (how === "higher") { if (ns > fee) { extra = ns; extraText = "Higher than the change fee, so it takes its place"; fee = 0; } }
        else if (how === "only") { extra = ns; extraText = "In place of the change fee"; fee = 0; }
        else ask({ key: "noshow-with", why: `The text gives a no-show fee of ${show(ns, cur)}. How does it go with the change fee?`, quote: cs[0].quote, choices: [{ value: "add", label: "Both are charged" }, { value: "higher", label: "The higher of the two" }, { value: "only", label: "Only the no-show fee" }] });
      }
    }
  }

  // Children and infants: the fare rule often gives them a lower fee without saying how much.
  const kids = sets.flatMap((s) => all(s.conditions, "child"));
  const share = (k: Kind): number | null => {
    if (k === "adult" || !(fee + extra)) return 100;
    const c = kids.filter((y) => y.who === k || y.who === "both"), given = a[`${k}-fee`];
    if (c.some((y) => y.free)) return 0;
    if (given !== undefined && given !== "" && +given >= 0 && +given <= 100) return +given;
    if (!c.length && k === "child") return 100;
    ask({ key: `${k}-fee`, why: c.length ? `The text gives ${k === "child" ? "children" : "infants"} a discount on fees but not how much. What part of the adult fee do they pay?` : "The text doesn't say what an infant pays to change. What part of the adult fee?", quote: c[0]?.quote, choices: [], number: "percent" });
    return null;
  };

  const lower = sets.flatMap((s) => all(s.conditions, "lower")), groups: GroupPrice[] = [];
  for (const [i, g] of t.groups.entries()) {
    const steps: Step[] = [], part = share(g.kind), g2 = o.groups[i], pct = part === null || part === 100 ? "" : `, ${part}% for ${g.kind === "infant" ? "an infant" : "a child"}`;
    // Fare.
    if (o.fare === "same") steps.push({ what: "fare", label: "Fare difference", how: "Same fare as on the ticket", amount: 0 });
    else {
      if (!g2) { ask({ key: "fares", why: "Enter the new fare for every passenger type.", choices: [] }); continue; }
      const rest = t.flown && o.covers === "rest", old = rest ? g.fare - (g.flownFare ?? 0) : g.fare, diff = g2.fare - old;
      const how = rest ? `${show(g2.fare, cur)} for the rest, less ${show(old, cur)} not used yet (${show(g.fare, cur)} paid, ${show(g.flownFare ?? 0, cur)} flown)` : `${show(g2.fare, cur)} new, less ${show(old, cur)} on the ticket`;
      if (rest && g.flownFare === undefined) { ask({ key: "flown", why: "Enter what the flown part of the ticket was worth.", choices: [] }); continue; }
      if (diff >= 0) steps.push({ what: "fare", label: "Fare difference", how, amount: diff });
      else {
        const kinds = new Set(lower.map((c) => c.result)), result = kinds.has("lost") ? "lost" : kinds.size === 1 ? [...kinds][0] : a.lower;
        if (result === "no") stops.push({ why: `The new fare is ${show(-diff, cur)} lower, and this fare can only change to an equal or higher one.`, quote: lower[0]?.quote ?? "" });
        else if (result === "lost") steps.push({ what: "fare", label: "Fare difference", how: `${how}. The new fare is lower and the rest is lost`, amount: 0 });
        else if (result === "refund") steps.push({ what: "credit", label: "Lower fare", how: `${how}. The rest goes against the fees`, amount: diff });
        else ask({ key: "lower", why: "The new fare is lower, and the text doesn't say clearly what happens to the rest.", quote: lower.map((c) => c.quote).join("\n") || undefined, choices: [{ value: "lost", label: "It is lost" }, { value: "refund", label: "It counts toward the fees" }, { value: "no", label: "A lower fare isn't allowed" }] });
      }
    }
    // Taxes, code by code. Less tax isn't given back unless the agent says that code can be.
    const paid = new Map<string, number>(), due = new Map<string, number>();
    for (const y of g.taxes) paid.set(y.code, (paid.get(y.code) ?? 0) + y.amount);
    if (t.flown && o.covers === "rest") for (const y of g.flownTaxes ?? []) paid.set(y.code, (paid.get(y.code) ?? 0) - y.amount);
    for (const y of g2?.taxes ?? g.taxes) due.set(y.code, (due.get(y.code) ?? 0) + y.amount);
    for (const code of new Set([...due.keys(), ...paid.keys()])) {
      const p = paid.get(code) ?? 0, d = due.get(code) ?? 0, back = d < p && a[`tax-${code}`] === "back";
      if (d === p) continue;
      steps.push({ what: "tax", label: `Tax ${code}`, how: d > p ? `${show(d, cur)} now, ${show(p, cur)} paid` : back ? `${show(d, cur)} now, ${show(p, cur)} paid. You marked it as given back` : `${show(d, cur)} now, ${show(p, cur)} paid. The ${show(p - d, cur)} left is not given back`, amount: d > p || back ? d - p : 0 });
    }
    if (part !== null) {
      if (touched.length) steps.push({ what: "fee", label: "Airline change fee", how: extra && !fee ? extraText : (feeText || "From the fare rule") + pct, amount: Math.round((fee * part) / 100) });
      if (extra) steps.push({ what: "noshow", label: "No-show fee", how: extraText + pct, amount: Math.round((extra * part) / 100) });
    }
    if (x.agencyFee) steps.push({ what: "agency", label: "Our service fee", how: "Your agency's own fee", amount: x.agencyFee });
    groups.push({ kind: g.kind, count: g.count, steps, each: steps.reduce((p, s) => p + s.amount, 0) });
  }
  if (sets.some((s) => all(s.conditions, "each").length)) notes.push("The fee is charged again for every later change.");
  if (sets.some((s) => all(s.conditions, "waiver").length)) notes.push("The rule waives the fee after a death in the family, with a certificate. Ask before you quote it.");
  const re = sets.flatMap((s) => all(s.conditions, "reprice")).filter((c) => c.when === now || c.when === "any");
  if (re.length && o.fare === "other") notes.push(re[0].fares === "today" ? "The rule prices the new fare at today's fares." : "The rule prices the new fare at the fares of the day the ticket was issued.");
  const sum = groups.reduce((p, g) => p + g.each * g.count, 0);
  return done(groups, Math.max(0, sum), Math.max(0, -sum));
}
const yesNo = (key: string, why: string, quote: string, no: string, yes: string): Ask => ({ key, why, quote, choices: [{ value: "no", label: no }, { value: "yes", label: yes }] });
