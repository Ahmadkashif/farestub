import { pretty } from "../engine/days.ts";
import { show } from "../engine/money.ts";
import type { Step } from "../engine/price.ts";
import { ink, red, sheet } from "../engine/sheet.ts";
import { Oops } from "../server/errors.ts";
import type { Scoped } from "../server/scoped.ts";
import { dayOf } from "../server/zone.ts";
import { type ChangeRow, type NewDate, type NoteRow, open, type Priced, priceOf, ready, type RuleText } from "./book.ts";
import { dates } from "./moves.ts";
import { counted, saying } from "./say.ts";

type NoteRule = { covers: string; signedBy: string; signedOn: string; conditions: { name: string; text: string; quote: string; by?: string }[]; settled: { quote: string; how: string; by: string; on: string }[] };
/** Everything the note says, as it stood when it was saved. */
export type NoteBody = {
  agency: string; sample: boolean; number: number; family: string; route: string; ticketNumber: string; madeOn: string; madeBy: string; currency: string;
  issued: string; was: string; now: string; used: boolean; noShow: boolean; fare: string; rules: NoteRule[]; answers: { why: string; value: string; by: string; on: string }[];
  groups: { who: string; steps: (Step & { amount: number })[]; each: number; count: number }[]; total: number; back: number; others: { dates: string; result: string }[];
};
const ruleOf = (r: RuleText, covers: string, day: (at: string) => string): NoteRule => ({
  covers, signedBy: r.by, signedOn: day(r.at), conditions: r.conditions.map((c) => ({ ...saying(c), quote: c.quote, ...(c.by ? { by: c.by } : {}) })),
  settled: r.unread.map((u) => ({ quote: u.quote, how: u.settled?.how === "added" ? "Added as a condition" : "Doesn't change this ticket", by: u.settled?.by ?? "", on: day(u.settled?.at ?? "") })),
});
const verdict = (p: Priced, cur: string) => (p.state === "stop" ? `Not allowed. ${p.stops[0].why}` : p.state === "ask" ? "Not priced" : p.back ? `${show(p.back, cur)} left over` : show(p.total, cur));
/** Plain words for the answers people gave, because the question itself may be gone by now. */
function answerName(k: string) {
  if (k.startsWith("rate-")) return `Exchange rate for ${k.slice(5)}`;
  if (k.startsWith("tax-")) return `Tax ${k.slice(4)} that is no longer due`;
  if (k.startsWith("advance-")) return "Does the time between buying and flying count for a change?";
  if (k.startsWith("which-")) return "Which change fee fits this ticket";
  if (/^[dn]\d*-/.test(k)) return `Is ${k.replace(/^[dn]\d*-/, "").replace(/(\d{4}-\d\d-\d\d)-(\d{4}-\d\d-\d\d|null)-.*/, (_x, a, b) => dates({ out: a, back: b === "null" ? null : b }))} allowed where the text is unclear (${k.split("-").findLast((p) => /[a-z]{3}/.test(p) && !["out", "back", "null"].includes(p))})?`;
  return { combine: "How the fees of two fares go together", validity: "Is the ticket still good on that date?", noshow: "What the airline does after a no-show", "noshow-with": "How the no-show fee goes with the change fee", lower: "What happens when the new fare is lower", "child-fee": "Part of the fee a child pays", "infant-fee": "Part of the fee an infant pays" }[k] ?? k;
}
const answerValue = (k: string, v: string) => (k.endsWith("-fee") ? `${v}%` : k.startsWith("which-") ? `Fee number ${+v + 1} in the text` : k.startsWith("tax-") ? "Given back" : ({ yes: "Yes", no: "No", highest: "Only the highest", sum: "Both", add: "Both are charged", higher: "The higher of the two", only: "Only the no-show fee", none: "No extra fee", lost: "It is lost", refund: "It counts toward the fees" }[v] ?? v));

export function bodyOf(row: ChangeRow, o: NewDate, p: Priced, x: { agency: string; sample: boolean; by: string; on: string }): NoteBody {
  const c = open(row), cur = c.ticket.currency, day = (at: string) => at && dayOf({ id: row.workspace_id }, at);
  return {
    agency: x.agency, sample: x.sample, number: row.number, family: row.family, route: row.route, ticketNumber: row.ticket_number, madeOn: x.on, madeBy: x.by, currency: cur,
    issued: c.ticket.issued, was: dates(c.ticket), now: dates(o), used: c.ticket.flown, noShow: c.ticket.noShow,
    fare: o.fare === "same" ? "Same fare as on the ticket" : o.rule ? "Another fare, with its own rule below" : `Another fare. Its stay, season and days were checked by ${o.checkedBy}`,
    rules: [...c.rules.map((r) => ruleOf(r, { both: "Both flights", out: "The way out", back: "The return" }[r.way], day)), ...(o.fare === "other" && o.rule ? [ruleOf(o.rule, "The new fare", day)] : [])],
    answers: Object.entries(c.answers).map(([k, a]) => ({ why: answerName(k), value: answerValue(k, a.value), by: a.by, on: day(a.at) })),
    groups: p.groups.map((g) => ({ who: counted(g.kind, g.count), steps: g.steps, each: g.each, count: g.count })), total: p.total, back: p.back,
    others: c.options.filter((y) => y.id !== o.id).map((y) => ({ dates: dates(y), result: verdict(priceOf(c, y, x.on), cur) })),
  };
}
/** Saves a new version. A saved note is never changed: the database refuses it. */
export function saveNote(ws: { name: string; sample: boolean; data: Scoped }, row: ChangeRow, optionId: string, by: string, on: string, at = new Date()): NoteRow {
  const c = open(row), o = c.options.find((x) => x.id === optionId);
  if (!o) throw new Oops(404, "That date is gone. Reload the page.");
  const p = priceOf(c, o, on);
  if (!ready(p)) throw new Oops(409, p.state === "stop" ? `This date is not allowed: ${p.stops[0].why}` : p.state === "ask" ? "Answer the open question for this date first." : "Read the fare rule to the end and confirm it first.", "not_ready");
  const version = Math.max(0, ...ws.data.list<NoteRow>("note", { where: { change_id: row.id } }).map((n) => n.version)) + 1;
  return ws.data.insert<NoteRow>("note", { change_id: row.id, change_number: row.number, version, option_id: o.id, body: bodyOf(row, o, p, { agency: ws.name, sample: ws.sample, by, on: dayOf({ id: row.workspace_id }, at) }), by_name: by, created_at: at.toISOString() });
}

export async function notePdf(b: NoteBody, version: number) {
  const s = await sheet(`Change ${b.number}, note ${version}`, "en-US", `${b.agency}, change ${b.number}, note ${version}.`), cur = b.currency;
  if (b.sample) s.text("SAMPLE. Made-up people, fares and rules.", { f: s.bold, color: red });
  s.text(`How the change of this ticket was priced`, { size: 18, f: s.bold, gap: 2 });
  s.text(`${b.agency}. Saved by ${b.madeBy} on ${pretty(b.madeOn)}. A saved note is never changed. A correction makes a new version.`, { size: 9, gap: 8 });
  s.fields([["Passengers", b.family], ["Route", b.route], ["Ticket number", b.ticketNumber || "Not given"]]);
  s.fields([["Ticket issued", pretty(b.issued)], ["Dates on the ticket", b.was], ["New dates", b.now]]);
  s.fields([["Used", b.used ? "The way out was flown" : "Not used yet"], ["No-show", b.noShow ? "Yes" : "No"], ["New fare", b.fare]]);
  s.heading("The sum");
  for (const g of b.groups) {
    s.table([g.who, "How", "Amount"], [130, 290, 100], [...g.steps.map((x) => [x.label, x.how, show(x.amount, cur)]), ["Each", g.count > 1 ? `Times ${g.count}` : "", show(g.each, cur)]], { right: [2] });
  }
  s.text(b.back ? `Left over: ${show(b.back, cur)}` : `Total to collect: ${show(b.total, cur)}`, { size: 14, f: s.bold, gap: 6 });
  for (const r of b.rules) {
    s.heading(`Fare rule: ${r.covers.toLowerCase()}`);
    s.text(`Read and confirmed by ${r.signedBy} on ${pretty(r.signedOn)}.`, { size: 9 });
    s.table(["Condition", "What it says", "The words in the rule"], [100, 170, 250], r.conditions.map((x) => [x.name, x.by ? `${x.text} (entered by ${x.by})` : x.text, x.quote || "Not in the pasted text"]), { size: 8.5 });
    if (r.settled.length) s.table(["Other sentences", "Decision"], [350, 170], r.settled.map((x) => [x.quote, `${x.how}. ${x.by}, ${pretty(x.on)}`]), { size: 8.5 });
  }
  if (b.answers.length) { s.heading("Questions the text left open"); s.table(["Question", "Answer", "Who"], [270, 120, 130], b.answers.map((a) => [a.why, a.value, `${a.by}, ${pretty(a.on)}`]), { size: 8.5 }); }
  if (b.others.length) { s.heading("Other dates that were checked"); s.table(["Dates", "Result"], [200, 320], b.others.map((o) => [o.dates, o.result]), { size: 8.5 }); }
  s.text("The fares and taxes were entered by the agency from its own reservation system. The airline decides in the end.", { size: 8.5, color: ink });
  return s.save();
}

/** A letter to the airline about a debit memo. The agent reads and sends it: Farestub sends nothing. */
export function letter(b: NoteBody, memo: { number: string; amount: number; on: string; why: string }, version: number) {
  const cur = b.currency, words = b.rules.flatMap((r) => r.conditions.filter((c) => c.quote && /fee|No-show|stay|Season|Blackout|Days|Lower|fares/i.test(c.name)).map((c) => `- ${c.name}: ${c.text}\n  "${c.quote.replace(/\s+/g, " ")}"`));
  return [
    `Debit memo ${memo.number}, dated ${pretty(memo.on)}, ${show(memo.amount, cur)}`, `Ticket ${b.ticketNumber || "[ticket number]"}, ${b.family}, ${b.route}`,
    `We ask you to look at this memo again.${memo.why ? ` The reason given was: ${memo.why}` : ""}`,
    `The ticket was issued on ${pretty(b.issued)} for ${b.was}. We changed it to ${b.now}. ${b.used ? "The way out had been flown." : "No part of it had been used."}`,
    `The fare rule in force said:\n${words.join("\n")}`,
    `We collected, for the whole ticket, ${show(b.total, cur)}:\n${b.groups.map((g) => `- ${g.who}, each: ${g.steps.filter((x) => x.what !== "agency" && x.amount).map((x) => `${x.label} ${show(x.amount, cur)}`).join(", ") || "nothing"}`).join("\n")}${b.groups.some((g) => g.steps.some((x) => x.what === "agency" && x.amount)) ? "\nThe total also holds our own service fee." : ""}`,
    `The attached note (version ${version}, saved on ${pretty(b.madeOn)}) shows every step. If you read the rule in another way, please send us the text you used.`, b.agency,
  ].join("\n\n");
}
