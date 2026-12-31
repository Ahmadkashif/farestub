import { z } from "zod";
import { isDay } from "../engine/days.ts";
import { currencies } from "../engine/money.ts";
import type { Say } from "../engine/read.ts";

const text = (max: number) => z.string().trim().max(max, "That is too long");
const day = z.string().refine(isDay, "Give a real date");
const amount = z.number("Enter an amount").int().min(0, "Enter an amount").max(100_000_000_00, "Check that amount");
const currency = z.string().refine((c) => currencies.includes(c), "We don't know that currency");
const tax = z.object({ code: z.string().trim().toUpperCase().regex(/^[A-Z0-9]{2}$/, "A tax code has two letters or digits"), amount });
const taxes = z.array(tax).max(60);
const group = z.object({ kind: z.enum(["adult", "child", "infant"]), count: z.number().int().min(1, "At least one").max(60), fare: amount, taxes, flownFare: amount.optional(), flownTaxes: taxes.optional() })
  .refine((g) => g.flownFare === undefined || g.flownFare <= g.fare, "The flown part can't be worth more than the whole fare");
const lang = z.enum(["en", "es", "fr", "pt", "tl"]);
export const TicketIn = z.object({ currency, issued: day, out: day, back: day.nullable(), flown: z.boolean(), noShow: z.boolean(), groups: z.array(group).min(1, "Add a passenger").max(8) })
  .refine((t) => !t.back || t.back >= t.out, { message: "The return is before the way out", path: ["back"] })
  .refine((t) => t.issued <= t.out, { message: "The ticket was issued after the first flight", path: ["issued"] });
const about = { family: text(80).min(1, "Give the family a name"), phone: text(40), lang, route: text(80).min(1, "Write the route, such as New York to Lagos"), ticket_number: text(40), agency_fee: amount, memo: text(2000) };
export const NewChange = z.object({ family: about.family, phone: about.phone.default(""), lang: lang.default("en"), route: about.route, ticket_number: about.ticket_number.default(""), agency_fee: amount.default(0), ticket: TicketIn });
const ruleText = z.string().trim().min(3, "Paste the rule text").max(60_000, "That text is too long. Paste one fare's rule at a time.");

const range = z.object({ from: z.string().regex(/^(\d{4}-)?\d{2}-\d{2}$/), to: z.string().regex(/^(\d{4}-)?\d{2}-\d{2}$/) }).refine((r) => [r.from, r.to].every((d) => isDay(d.length === 5 ? `2028-${d}` : d)), "Give real dates");
const money = z.object({ amount, currency }), when = z.enum(["before", "after", "any"]), way = z.enum(["out", "back", "both", "unsaid"]);
const stay = z.object({ n: z.number().int().min(0).max(400), unit: z.enum(["hour", "day", "month", "weekday"]), from: z.enum(["departure", "arrival"]) }).refine((s) => s.unit !== "weekday" || s.n <= 6, "Pick a day of the week");
export const ConditionIn = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("change"), when, allowed: z.boolean(), fees: z.array(money).max(4), per: z.enum(["ticket", "direction", "unsaid"]) }),
  z.object({ kind: z.literal("noshow"), when, allowed: z.boolean(), fees: z.array(money).max(4) }),
  z.object({ kind: z.literal("noshow-with"), how: z.enum(["add", "higher", "only"]) }),
  z.object({ kind: z.literal("highest") }), z.object({ kind: z.literal("difference") }),
  z.object({ kind: z.literal("lower"), result: z.enum(["lost", "refund", "no"]) }),
  z.object({ kind: z.literal("reprice"), when, fares: z.enum(["today", "issue"]) }),
  z.object({ kind: z.literal("min"), stay: z.array(stay).min(1).max(4) }), z.object({ kind: z.literal("max"), stay }),
  z.object({ kind: z.literal("season"), ranges: z.array(range).min(1).max(20), way }), z.object({ kind: z.literal("blackout"), ranges: z.array(range).min(1).max(20), way }),
  z.object({ kind: z.literal("days"), days: z.array(z.number().int().min(0).max(6)).min(1, "Pick a day").max(7), way }),
  z.object({ kind: z.literal("travel"), from: day.optional(), until: day.optional() }), z.object({ kind: z.literal("validity"), months: z.number().int().min(1).max(36) }),
  z.object({ kind: z.literal("advance"), days: z.number().int().min(0).max(365) }), z.object({ kind: z.literal("child"), who: z.enum(["child", "infant", "both"]), free: z.boolean() }),
  z.object({ kind: z.literal("each") }), z.object({ kind: z.literal("waiver") }), z.object({ kind: z.literal("none"), of: z.enum(["min", "max", "season", "blackout", "days", "travel"]) }),
]) satisfies z.ZodType<Say>;

const id = z.string().max(40), DateIn = z.object({ out: day, back: day.nullable(), fare: z.enum(["same", "other"]), covers: z.enum(["whole", "rest"]).default("whole"), groups: z.array(z.object({ fare: amount, taxes })).max(8) });
/** Everything an agent can do to a change. `rule` is a ticket rule's id, or, for a date's own fare, that rule's id or the date's. */
export const Move = z.discriminatedUnion("do", [
  z.object({ do: z.literal("about"), change: z.object(about).partial() }),
  z.object({ do: z.literal("ticket"), ticket: TicketIn }),
  z.object({ do: z.literal("rule-add"), text: ruleText, way: z.enum(["both", "out", "back"]).default("both") }),
  z.object({ do: z.literal("rule-remove"), rule: id }),
  z.object({ do: z.literal("rule-way"), rule: id, way: z.enum(["both", "out", "back"]) }),
  z.object({ do: z.literal("condition-set"), rule: id, id: id.optional(), say: ConditionIn, quote: text(2000).default("") }),
  z.object({ do: z.literal("condition-remove"), rule: id, id }),
  z.object({ do: z.literal("settle"), rule: id, id, how: z.enum(["none", "added", "undo"]) }),
  z.object({ do: z.literal("sign"), rule: id }),
  z.object({ do: z.literal("date-add"), date: DateIn }), z.object({ do: z.literal("date-set"), id, date: DateIn }), z.object({ do: z.literal("date-remove"), id }),
  z.object({ do: z.literal("date-rule"), id, text: ruleText }), z.object({ do: z.literal("date-checked"), id }),
  z.object({ do: z.literal("answer"), key: z.string().max(120), value: text(40) }),
  z.object({ do: z.literal("quote"), until: day, ids: z.array(id).min(1, "Pick at least one date").max(20) }),
  z.object({ do: z.literal("chosen"), id: z.string().max(40) }),
  z.object({ do: z.literal("reissued"), on: day, ticket: text(40).default("") }),
  z.object({ do: z.literal("memo"), on: day, number: text(60).min(1, "Give the memo's number"), amount, why: text(1000).default("") }),
  z.object({ do: z.literal("disputed"), on: day }), z.object({ do: z.literal("won"), on: day }), z.object({ do: z.literal("paid"), on: day, amount }),
  z.object({ do: z.literal("dropped") }), z.object({ do: z.literal("reopen") }),
]);
export type Move = z.infer<typeof Move>;
export const FamilyMove = z.discriminatedUnion("do", [z.object({ do: z.literal("choose"), id: z.string().max(40) }), z.object({ do: z.literal("call") }), z.object({ do: z.literal("lang"), lang })]);
