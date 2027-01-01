import { type Answers, type Group, type Option, type Price, price, type Ticket } from "../engine/price.ts";
import type { Lang, Quote } from "../engine/quote.ts";
import type { Condition, Reading, Unread } from "../engine/read.ts";
import { db } from "../server/db.ts";
import { dayOf, today } from "../server/zone.ts";

export type Status = "open" | "quoted" | "chosen" | "reissued" | "memo" | "disputed" | "won" | "paid" | "dropped";
export type Settled = { how: "none" | "added"; by: string; at: string };
export type Held = Condition & { /** Set when a person wrote or corrected it. */ by?: string };
/** A pasted fare rule: the text, what was read in it, and the name of the person who confirmed the reading. */
export type RuleText = { id: string; text: string; conditions: Held[]; unread: (Unread & { settled?: Settled })[]; refunds: string[]; left: string[]; by: string; at: string };
export type TicketRule = RuleText & { way: "both" | "out" | "back" };
export type NewDate = Omit<Option, "rules"> & { id: string; rule?: RuleText };
export type Answer = { value: string; by: string; at: string };
export type After = { reissued?: { on: string; ticket: string; by: string }; memo?: { on: string; number: string; amount: number; why: string }; dispute?: { on: string; by: string }; end?: { on: string; how: "won" | "paid"; amount: number } };
export type ChangeRow = {
  id: string; workspace_id: string; created_at: string; updated_at: string; number: number; family: string; phone: string; lang: Lang; route: string; ticket_number: string;
  ticket: string; agency_fee: number; rules: string; options: string; answers: string; memo: string; quote: string | null; chosen: string | null; chosen_at: string | null; chosen_on: string | null; status: Status; after: string; finished_at: string | null;
};
export type NoteRow = { id: string; created_at: string; change_id: string; change_number: number; version: number; option_id: string; body: string; by_name: string };
export type Change = { row: ChangeRow; ticket: Ticket; rules: TicketRule[]; options: NewDate[]; answers: Record<string, Answer>; quote: Quote | null; after: After };

export function open(row: ChangeRow): Change {
  const j = <T,>(s: string) => JSON.parse(s) as T;
  return { row, ticket: j<Ticket>(row.ticket), rules: j<TicketRule[]>(row.rules), options: j<NewDate[]>(row.options), answers: j<Record<string, Answer>>(row.answers), quote: row.quote ? j<Quote>(row.quote) : null, after: j<After>(row.after) };
}
/** The workspace a change belongs to. Its time zone says what day it is. */
export const at = (r: Pick<ChangeRow, "workspace_id">) => ({ id: r.workspace_id });
export const title = (r: Pick<ChangeRow, "number" | "family">) => `Change ${r.number}, ${r.family}`;
export const people = (t: Ticket) => t.groups.reduce((n, g) => n + g.count, 0);
export const nextNumber = (workspaceId: string) => (db().prepare("select coalesce(max(number), 0) + 1 n from change where workspace_id = ?").get(workspaceId) as { n: number }).n;

/** What still stands between this rule and a price we may send: sentences nobody settled, and a missing signature. */
export function openPoints(r: RuleText | undefined): { unread: number; signed: boolean } {
  return { unread: r?.unread.filter((u) => !u.settled).length ?? 0, signed: !!r?.by };
}
export type Priced = Price & { option: NewDate; /** True when every rule behind this price was read to the end and signed. */ firm: boolean };
export function priceOf(c: Change, o: NewDate, on = today(at(c.row))): Priced {
  const answers: Answers = Object.fromEntries(Object.entries(c.answers).map(([k, a]) => [k, a.value]));
  const { rule, ...rest } = o;
  const p = price(c.ticket, c.rules.map((r) => ({ way: r.way, conditions: r.conditions })), { ...rest, ...(rule ? { rules: rule.conditions } : {}) }, { today: on, agencyFee: c.row.agency_fee, answers });
  const behind: RuleText[] = [...c.rules, ...(o.fare === "other" && rule ? [rule] : [])];
  return { ...p, option: o, firm: behind.length > 0 && behind.every((r) => { const x = openPoints(r); return x.signed && !x.unread; }) };
}
export const ready = (p: Priced) => p.state === "ok" && p.firm;
/** A finished change is shown as it stood on the day it was decided. A date that has passed since then was still fine that day. */
export function asOf(c: Change): string {
  if (!["reissued", "memo", "disputed", "won", "paid", "dropped"].includes(c.row.status)) return today(at(c.row));
  return c.row.chosen_on ?? c.quote?.on ?? c.quote?.at.slice(0, 10) ?? dayOf(at(c.row), c.row.created_at);
}
/** One line for the list of changes: what this ticket is waiting for. */
export function waiting(c: Change): string {
  const s = c.row.status;
  if (s === "dropped") return "Not changed";
  if (s === "won") return "Debit memo taken back";
  if (s === "paid") return "Debit memo paid";
  if (s === "disputed") return "Waiting for the airline's answer";
  if (s === "memo") return "Answer the debit memo";
  if (s === "reissued") return "New ticket issued";
  if (s === "chosen") return c.row.chosen === "call" ? "Family wants a call" : "Family chose a date. Issue the new ticket";
  if (s === "quoted") return c.quote && c.quote.until < today(at(c.row)) ? "Quote has ended. Send a new one" : "Waiting for the family";
  if (!c.rules.length) return "Paste the fare rule";
  const left = c.rules.reduce((n, r) => n + openPoints(r).unread, 0);
  if (left) return `${left} ${left === 1 ? "sentence" : "sentences"} to settle`;
  if (c.rules.some((r) => !r.by)) return "Confirm the rule";
  if (!c.options.length) return "Add the new dates";
  const ps = c.options.map((o) => priceOf(c, o));
  if (ps.some((p) => p.state === "ask")) return "A question to answer";
  return ps.some(ready) ? "Ready to send" : ps.every((p) => p.state === "stop") ? "No date is allowed" : "Confirm the rule";
}
/** Whose move it is, for the list. */
export function turn(c: Change): "us" | "them" | "done" {
  const s = c.row.status;
  if (["reissued", "won", "paid", "dropped"].includes(s)) return "done";
  return s === "disputed" || (s === "quoted" && !!c.quote && c.quote.until >= today(at(c.row))) ? "them" : "us";
}
export const ruleFrom = (r: Reading, text: string, id: string): RuleText => ({ id, text, conditions: r.conditions, unread: r.unread, refunds: r.refunds, left: r.left, by: "", at: "" });
/** True when the family was told something that no longer holds: a fare, a rule or a tax was changed after the quote was sent. */
export function stale(c: Change): boolean {
  return !!c.quote && c.quote.offers.some((q) => { const o = c.options.find((x) => x.id === q.id), p = o && priceOf(c, o); return !p || !ready(p) || p.total !== q.total || p.back !== q.credit || o.out !== q.out || o.back !== q.back; });
}
export type { Group };
