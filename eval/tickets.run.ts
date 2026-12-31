import { toMinor } from "../src/engine/money.ts";
import { type Kind, type Option, type Price, price, type RuleSet, type Tax, type Ticket } from "../src/engine/price.ts";
import { amounts, readRules } from "../src/engine/read.ts";
import { type Case, cases } from "./tickets.ts";

const taxes = (s: string | undefined, cur: string): Tax[] => [...(s ?? "").matchAll(/([A-Z0-9]{2}) ([\d.]+)/g)].map((m) => ({ code: m[1], amount: toMinor(m[2], cur)! }));
export function build(c: Case) {
  const cur = c.t.currency ?? "USD", m = (n: number) => toMinor(String(n), cur)!, people = c.t.people ?? [["adult", 1, c.t.fare ?? 700, c.t.taxes]];
  const t: Ticket = {
    currency: cur, issued: c.t.issued!, out: c.t.out!, back: c.t.back ?? null, flown: !!c.t.flown, noShow: !!c.t.noShow,
    groups: people.map((p) => ({ kind: p[0] as Kind, count: p[1] as number, fare: m(p[2] as number), taxes: taxes(p[3] as string, cur), ...(c.t.flownFare !== undefined ? { flownFare: m(c.t.flownFare), flownTaxes: taxes(c.t.flownTaxes, cur) } : {}) })),
  };
  const o: Option = { out: t.out, back: t.back, fare: "same", covers: "whole", ...c.o, groups: t.groups.map((g, i) => ({ fare: c.o.fares ? m(c.o.fares[i]) : g.fare, taxes: c.o.taxesNow ? taxes(c.o.taxesNow[i], cur) : g.taxes })) };
  const sets: RuleSet[] = c.back ? [{ way: "out", conditions: readRules(c.rule).conditions }, { way: "back", conditions: readRules(c.back).conditions }] : [{ way: "both", conditions: readRules(c.rule).conditions }];
  return { t, o, sets, x: { today: t.flown ? t.out : t.issued, agencyFee: m(c.agency ?? 0), answers: c.answers ?? {} } };
}
const right = (c: Case, p: Price, cur: string) => "total" in c.want ? p.state === "ok" && p.total === toMinor(String(c.want.total), cur) : "stop" in c.want ? p.state === "stop" && p.stops.some((s) => s.why.includes((c.want as { stop: string }).stop)) : p.state === "ask" && p.asks.some((a) => a.key.includes((c.want as { ask: string }).ask));

/** The quick sum: new fare less old fare, plus the first amount after "changes". No dates, no questions. */
function quick(c: Case, b: ReturnType<typeof build>) {
  const from = c.rule.search(/CHANGE/), fee = amounts(c.rule.slice(Math.max(0, from)))[0]?.amount ?? 0;
  return b.t.groups.reduce((s, g, i) => s + g.count * (Math.max(0, b.o.groups[i].fare - g.fare) + b.o.groups[i].taxes.reduce((x, y) => x + y.amount, 0) - g.taxes.reduce((x, y) => x + y.amount, 0) + fee + b.x.agencyFee), 0);
}
export function runTickets() {
  const wrong: string[] = []; let simple = 0, unsafe = 0;
  for (const c of cases) {
    const b = build(c), p = price(b.t, b.sets, b.o, b.x);
    if (!right(c, p, b.t.currency)) wrong.push(`${c.name}: got ${JSON.stringify({ state: p.state, total: p.total, stops: p.stops.map((s) => s.why), asks: p.asks.map((a) => a.key) })}, by hand ${JSON.stringify(c.want)}`);
    const q = quick(c, b);
    if ("total" in c.want && q === toMinor(String(c.want.total), b.t.currency)) simple++;
    if ("stop" in c.want) unsafe++;
  }
  return { of: cases.length, right: cases.length - wrong.length, simple, unsafe, wrong };
}
