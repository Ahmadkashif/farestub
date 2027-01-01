import { randomUUID } from "node:crypto";
import { addDays, pretty } from "../engine/days.ts";
import { show } from "../engine/money.ts";
import type { Ticket } from "../engine/price.ts";
import type { Quote } from "../engine/quote.ts";
import { type Condition, readRules, type Say } from "../engine/read.ts";
import { Oops } from "../server/errors.ts";
import { dayOf } from "../server/zone.ts";
import { type Answer, type Change, type ChangeRow, type NewDate, open, openPoints, people, priceOf, ready, ruleFrom, type RuleText, type Status, title } from "./book.ts";
import type { Move } from "./input.ts";
import { saying } from "./say.ts";

const id = () => randomUUID().slice(0, 8);
const closed: Status[] = ["reissued", "memo", "disputed", "won", "paid", "dropped"];
export const isClosed = (s: Status) => closed.includes(s);
/** One step back, for a click that was a mistake. */
const before: Partial<Record<Status, Status>> = { reissued: "chosen", memo: "reissued", disputed: "memo", won: "memo", paid: "memo" };
type Done = { set: Partial<ChangeRow>; what: string; subject?: string };
const j = JSON.stringify;

/** Works out what one move changes. Throws a sentence the agent can act on when it isn't possible. */
export function make(row: ChangeRow, m: Move, by: string, now = new Date()): Done {
  const c = open(row), at = now.toISOString(), day = dayOf({ id: row.workspace_id }, now), { rules, options, answers } = c;
  if (closed.includes(row.status) && !["reissued", "memo", "disputed", "won", "paid", "reopen", "about"].includes(m.do)) throw new Oops(409, row.status === "dropped" ? "This change was put away. Open it again first." : "The new ticket is out, so this record stays as it is. Step back first if that was a mistake.", "closed");
  // Answers belong to the words they were given for. Exchange rates and tax decisions stay.
  const keep = () => j(Object.fromEntries(Object.entries(answers).filter(([k]) => /^(rate|tax)-/.test(k))));
  const date = (x: string) => { const o = options.find((y) => y.id === x); if (!o) throw new Oops(404, "That date is gone. Reload the page."); return o; };
  const at1 = (x: string): RuleText => { const r = rules.find((y) => y.id === x) ?? options.find((y) => y.id === x || y.rule?.id === x)?.rule; if (!r) throw new Oops(404, "That rule is gone. Reload the page."); return r; };
  const store = (): Partial<ChangeRow> => ({ rules: j(rules), options: j(options) });
  const read = (text: string): RuleText => ruleFrom(readRules(text), text, id());
  const fits = (d: { groups: unknown[]; back: string | null }) => { if (d.groups.length !== c.ticket.groups.length) throw new Oops(400, "Enter the new fare and taxes for each kind of passenger."); if (!d.back !== !c.ticket.back) throw new Oops(400, c.ticket.back ? "This is a round trip. Give both dates." : "This is a one-way ticket. Leave the return empty."); };
  const step = (to: Status, from: Status[], say: string) => { if (!from.includes(row.status)) throw new Oops(409, say, "order"); return to; };
  const after = (x: object) => j({ ...c.after, ...x });
  // After a move to a zone further west, the step before it can be tomorrow here. Today is then taken. Further ahead it was typed in, and the order holds.
  const past = (d: string, from: string | undefined, what: string) => { if (d > day) throw new Oops(400, "That day is still to come."); if (from && d < from && !(d === day && from <= addDays(day, 1))) throw new Oops(400, `That is before ${what} on ${pretty(from)}.`); };

  switch (m.do) {
    case "about": {
      const { agency_fee, ...rest } = m.change;
      if (agency_fee !== undefined && agency_fee !== row.agency_fee && closed.includes(row.status)) throw new Oops(409, "The new ticket is out, so the price stays as it is.", "closed");
      return { set: { ...rest, ...(agency_fee !== undefined ? { agency_fee } : {}) }, what: "changed" };
    }
    case "ticket": {
      const same = m.ticket.groups.length === c.ticket.groups.length && m.ticket.groups.every((g, i) => g.kind === c.ticket.groups[i].kind), way = !m.ticket.back === !c.ticket.back;
      if (options.length && (!same || !way)) throw new Oops(409, "Take the new dates out first. They were entered for other passengers or another kind of trip.");
      if (m.ticket.groups.some((g) => m.ticket.flown && g.flownFare === undefined)) throw new Oops(400, "Part of the ticket was flown. Enter what that part was worth.");
      return { set: { ticket: j(m.ticket), answers: keep() }, what: "ticket", subject: tell(m.ticket) };
    }
    case "rule-add": {
      if (rules.length >= 4) throw new Oops(409, "A ticket can hold four rules here.");
      const r = read(m.text);
      if (!r.conditions.length && !r.unread.length && !r.refunds.length) throw new Oops(400, "We found no rule in that text. Paste the part with penalties, stay and season.");
      return { set: { rules: j([...rules, { ...r, way: m.way }]), answers: keep() }, what: "rule.added", subject: `${r.conditions.length} conditions, ${r.unread.length} sentences to settle` };
    }
    case "rule-remove": at1(m.rule); return { set: { rules: j(rules.filter((r) => r.id !== m.rule)), answers: keep() }, what: "rule.removed" };
    case "rule-way": { const r = rules.find((x) => x.id === m.rule); if (!r) throw new Oops(404, "That rule is gone. Reload the page."); r.way = m.way; r.by = r.at = ""; return { set: { ...store(), answers: keep() }, what: "rule.changed", subject: { both: "both flights", out: "the way out", back: "the return" }[m.way] }; }
    case "condition-set": {
      const r = at1(m.rule), old = m.id ? r.conditions.find((x) => x.id === m.id) : undefined;
      if (m.id && !old) throw new Oops(404, "That condition is gone. Reload the page.");
      const next = { ...m.say, id: old?.id ?? id(), quote: old?.quote ?? m.quote, by } as Condition & { by: string };
      r.conditions = old ? r.conditions.map((x) => (x.id === old.id ? next : x)) : [...r.conditions, next];
      r.by = r.at = "";
      return { set: { ...store(), answers: keep() }, what: old ? "condition.changed" : "condition.added", subject: old ? `${line(old)}, now ${line(next)}` : line(next) };
    }
    case "condition-remove": {
      const r = at1(m.rule), old = r.conditions.find((x) => x.id === m.id);
      if (!old) throw new Oops(404, "That condition is gone. Reload the page.");
      r.conditions = r.conditions.filter((x) => x.id !== m.id);
      // The words stay on the page as something to settle, so a condition never leaves without a trace.
      if (old.quote) r.unread.push({ id: id(), quote: old.quote, about: old.kind === "min" || old.kind === "max" || old.kind === "season" || old.kind === "blackout" || old.kind === "days" || old.kind === "travel" || old.kind === "advance" ? old.kind : "change", settled: { how: "none", by, at } });
      r.by = r.at = "";
      return { set: { ...store(), answers: keep() }, what: "condition.removed", subject: line(old) };
    }
    case "settle": {
      const r = at1(m.rule), u = r.unread.find((x) => x.id === m.id);
      if (!u) throw new Oops(404, "That sentence is gone. Reload the page.");
      if (m.how === "undo") { delete u.settled; r.by = r.at = ""; } else u.settled = { how: m.how, by, at };
      return { set: store(), what: m.how === "undo" ? "sentence.opened" : "sentence.settled", subject: u.quote.slice(0, 120) };
    }
    case "sign": {
      const r = at1(m.rule), left = openPoints(r).unread;
      if (left) throw new Oops(409, `Settle ${left === 1 ? "the last sentence" : `the ${left} open sentences`} first.`, "unread");
      r.by = by; r.at = at;
      return { set: store(), what: "rule.signed" };
    }
    case "date-add": case "date-set": {
      fits(m.date);
      const old = m.do === "date-set" ? date(m.id) : undefined;
      if (!old && options.length >= 12) throw new Oops(409, "Twelve dates is the most for one ticket. Take one out first.");
      const kept = m.date.fare === "other" && old?.fare === "other" ? { rule: old.rule, ...(old.out === m.date.out && old.back === m.date.back && j(old.groups.map((g) => g.fare)) === j(m.date.groups.map((g) => g.fare)) ? { checkedBy: old.checkedBy } : {}) } : {};
      const next: NewDate = { ...m.date, groups: m.date.fare === "same" ? m.date.groups.map((g, i) => ({ ...g, fare: c.ticket.groups[i].fare })) : m.date.groups, id: old?.id ?? id(), ...kept };
      return { set: { options: j(old ? options.map((o) => (o.id === old.id ? next : o)) : [...options, next].sort((a, b) => `${a.back ?? a.out}`.localeCompare(b.back ?? b.out))) }, what: old ? "date.changed" : "date.added", subject: dates(next) };
    }
    case "date-remove": { const o = date(m.id); if (row.chosen === m.id) throw new Oops(409, "The family chose this date, so it stays."); return { set: { options: j(options.filter((x) => x.id !== m.id)) }, what: "date.removed", subject: dates(o) }; }
    case "date-rule": { const o = date(m.id); if (o.fare === "same") throw new Oops(409, "This date uses the fare already on the ticket."); o.rule = read(m.text); delete o.checkedBy; return { set: store(), what: "rule.added", subject: `For ${dates(o)}` }; }
    case "date-checked": { const o = date(m.id); if (o.fare === "same") throw new Oops(409, "This date uses the fare already on the ticket."); delete o.rule; o.checkedBy = by; return { set: store(), what: "date.checked", subject: dates(o) }; }
    case "answer": {
      const asked = options.flatMap((o) => priceOf(c, o, day).asks).find((q) => q.key === m.key);
      if (m.value === "") { const { [m.key]: _gone, ...rest } = answers; return { set: { answers: j(rest) }, what: "answer.cleared" }; }
      const tax = /^tax-[A-Z0-9]{2}$/.test(m.key) && m.value === "back";
      if (!asked && !tax && !(m.key in answers)) throw new Oops(409, "That question is no longer open. Reload the page.");
      if (asked?.choices.length && !asked.choices.some((x) => x.value === m.value)) throw new Oops(400, "Pick one of the answers.");
      if (m.key.startsWith("rate-") && !(+m.value > 0 && +m.value < 1e7)) throw new Oops(400, "Enter the rate as a number, such as 1,540.25 without the comma.");
      if (m.key.endsWith("-fee") && !/^\d{1,3}$/.test(m.value)) throw new Oops(400, "Enter a whole number from 0 to 100.");
      if (m.key.endsWith("-fee") && +m.value > 100) throw new Oops(400, "Enter a whole number from 0 to 100.");
      if (asked && !asked.choices.length && !asked.number) throw new Oops(400, "This one can't be answered with a click. Add what is missing.");
      return { set: { answers: j({ ...answers, [m.key]: { value: m.value, by, at } satisfies Answer }) }, what: "answered", subject: `${asked?.why ?? m.key}: ${asked?.choices.find((x) => x.value === m.value)?.label ?? m.value}` };
    }
    case "quote": {
      if (!c.rules.length) throw new Oops(409, "Paste the fare rule first.");
      if (m.until < day) throw new Oops(400, "The last day of these prices has passed.");
      const ps = options.map((o) => priceOf(c, o, day)), pick = ps.filter((p) => m.ids.includes(p.option.id)), bad = pick.find((p) => !ready(p));
      if (!pick.length) throw new Oops(400, "Pick at least one date.");
      if (bad) throw new Oops(409, bad.state === "stop" ? `${dates(bad.option)} is not allowed: ${bad.stops[0].why}` : bad.state === "ask" ? `${dates(bad.option)} still has a question to answer.` : "Read the fare rule to the end and confirm it first.", "not_ready");
      const quote: Quote = { currency: c.ticket.currency, people: people(c.ticket), route: row.route, lang: row.lang, until: m.until, by, at, on: day, offers: pick.map((p) => ({ id: p.option.id, out: p.option.out, back: p.option.back, total: p.total, credit: p.back })), not: ps.filter((p) => p.state === "stop").map((p) => ({ out: p.option.out, back: p.option.back })) };
      return { set: { quote: j(quote), status: "quoted", chosen: null, chosen_at: null, chosen_on: null }, what: "quoted", subject: quote.offers.map((o) => `${pretty(o.back ?? o.out)}: ${show(o.total, quote.currency)}`).join(", ") };
    }
    case "chosen": { const o = date(m.id); if (!ready(priceOf(c, o, day))) throw new Oops(409, "That date has no confirmed price yet.", "not_ready"); return { set: { chosen: o.id, chosen_at: at, chosen_on: day, status: step("chosen", ["open", "quoted", "chosen"], "The new ticket is already out.") }, what: "chosen", subject: dates(o) }; }
    case "reissued": {
      step("reissued", ["chosen"], "Mark the date the family chose first.");
      if (!row.chosen || row.chosen === "call") throw new Oops(409, "The family asked for a call. Mark the date they chose first.", "order");
      past(m.on, c.ticket.issued, "the ticket was issued");
      return { set: { status: "reissued", after: j({ reissued: { on: m.on, ticket: m.ticket, by } }) }, what: "reissued", subject: dates(date(row.chosen)) };
    }
    case "memo": step("memo", ["reissued"], "A debit memo comes after the new ticket. Mark the ticket as issued first."); past(m.on, c.after.reissued?.on, "the new ticket was issued"); return { set: { status: "memo", after: after({ memo: { on: m.on, number: m.number, amount: m.amount, why: m.why } }) }, what: "memo", subject: `${m.number}, ${show(m.amount, c.ticket.currency)}` };
    case "disputed": step("disputed", ["memo"], "Write down the debit memo first."); past(m.on, c.after.memo?.on, "the memo came"); return { set: { status: "disputed", after: after({ dispute: { on: m.on, by } }) }, what: "disputed" };
    case "won": step("won", ["memo", "disputed"], "Write down the debit memo first."); past(m.on, c.after.dispute?.on ?? c.after.memo?.on, "the last step"); return { set: { status: "won", after: after({ end: { on: m.on, how: "won", amount: 0 } }) }, what: "won" };
    case "paid": step("paid", ["memo", "disputed"], "Write down the debit memo first."); past(m.on, c.after.dispute?.on ?? c.after.memo?.on, "the last step"); return { set: { status: "paid", after: after({ end: { on: m.on, how: "paid", amount: m.amount } }) }, what: "paid", subject: show(m.amount, c.ticket.currency) };
    case "dropped": return { set: { status: "dropped" }, what: "dropped" };
    case "reopen": {
      if (row.status === "dropped") return { set: { status: row.chosen ? "chosen" : row.quote ? "quoted" : "open" }, what: "reopened" };
      if (row.status === "chosen") return { set: { status: row.quote ? "quoted" : "open", chosen: null, chosen_at: null, chosen_on: null }, what: "reopened" };
      const to = before[row.status]; if (!to) throw new Oops(409, "There is no step to go back.");
      const a = { ...c.after }; if (row.status === "won" || row.status === "paid") { delete a.end; if (a.dispute) return { set: { status: "disputed", after: j(a) }, what: "reopened" }; } else delete a[row.status === "disputed" ? "dispute" : row.status as "reissued" | "memo"];
      return { set: { status: to, after: j(a) }, what: "reopened" };
    }
  }
}
export const dates = (o: { out: string; back: string | null }) => (o.back ? `${pretty(o.out)} to ${pretty(o.back)}` : pretty(o.out));
const line = (c: Say) => { const s = saying(c); return `${s.name}: ${s.text}`; };
const tell = (t: Ticket) => `${dates(t)}, ${show(t.groups.reduce((n, g) => n + g.count * g.fare, 0), t.currency)}`;
export { title };
