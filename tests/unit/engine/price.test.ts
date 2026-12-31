import { describe, expect, test } from "vitest";
import { addMonths, inRange, readDay } from "@/engine/days";
import { convert, currencies, plain, show, toMinor } from "@/engine/money";
import { type Answers, type Option, price, type RuleSet, type Ticket } from "@/engine/price";
import { readRules, type Say } from "@/engine/read";
import { cases } from "../../../eval/tickets";
import { build, runTickets } from "../../../eval/tickets.run";

test("40 tickets give the total or the verdict worked out by hand", () => {
  const r = runTickets();
  expect(r.wrong).toEqual([]);
  expect([r.of, r.right]).toEqual([40, 40]);
});
test("the steps always add up to the total", () => {
  for (const c of cases) {
    const b = build(c), p = price(b.t, b.sets, b.o, b.x), sum = p.groups.reduce((n, g) => n + g.count * g.steps.reduce((m, s) => m + s.amount, 0), 0);
    expect([c.name, p.total - p.back]).toEqual([c.name, sum]);
  }
});

const t = (x: Partial<Ticket> = {}): Ticket => ({ currency: "USD", issued: "2026-05-01", out: "2026-08-05", back: "2026-08-12", flown: false, noShow: false, groups: [{ kind: "adult", count: 1, fare: 70000, taxes: [] }], ...x });
const set = (...says: Say[]): RuleSet[] => [{ way: "both", conditions: says.map((s, i) => ({ ...s, id: `c${i}`, quote: `words ${i}` })) }];
const fee: Say = { kind: "change", when: "any", allowed: true, fees: [{ amount: 15000, currency: "USD" }], per: "unsaid" };
const run = (tk: Ticket, sets: RuleSet[], o: Partial<Option> = {}, answers: Answers = {}, today = "2026-06-01") => price(tk, sets, { out: tk.out, back: "2026-08-26", fare: "same", covers: "whole", groups: tk.groups.map((g) => ({ fare: g.fare, taxes: g.taxes })), ...o }, { today, agencyFee: 0, answers });

describe("no price without a rule", () => {
  test("no rule at all", () => expect(run(t(), []).asks.map((a) => a.key)).toEqual(["rule"]));
  test("a rule for the wrong flight", () => expect(run(t(), [{ way: "out", conditions: set(fee)[0].conditions }]).asks.map((a) => a.key)).toEqual(["rule-back"]));
  test("another fare that nobody checked", () => expect(run(t(), set(fee), { fare: "other", groups: [{ fare: 80000, taxes: [] }] }).asks.map((a) => a.key)).toEqual(["own-rules"]));
});
test("another fare's own rule is held against the new dates", () => {
  const rules = readRules("MINIMUM STAY\n  TRAVEL MUST COMMENCE NO EARLIER THAN 30 DAYS AFTER DEPARTURE.\n").conditions;
  expect(run(t(), set(fee), { fare: "other", rules, groups: [{ fare: 80000, taxes: [] }] })).toMatchObject({ state: "stop", stops: [{ why: "Too early. The return can start on 4 Sep 2026 at the soonest." }] });
  expect(run(t(), set(fee), { fare: "other", rules, back: "2026-09-04", groups: [{ fare: 80000, taxes: [] }] })).toMatchObject({ state: "ok", total: 25000 });
});
test("dates that make no sense are stopped", () => {
  expect(run(t(), set(fee), { back: "2026-08-12" }).stops[0].why).toBe("These are the dates already on the ticket.");
  expect(run(t(), set(fee), { back: "2026-08-01" }).stops[0].why).toBe("The return is before the way out.");
  expect(run(t(), set(fee), {}, {}, "2027-01-01").stops[0].why).toBe("This date has passed.");
  expect(run(t({ flown: true }), set(fee), { out: "2026-08-06" }).stops[0].why).toContain("already flown");
});
test("each open question takes every answer it offers", () => {
  const two = set({ ...fee, when: "before" }, { ...fee, when: "before", fees: [{ amount: 9000, currency: "USD" }] }), missed = t({ noShow: true }), ns: Say = { kind: "noshow", when: "any", allowed: true, fees: [{ amount: 20000, currency: "USD" }] };
  const pair: RuleSet[] = [{ way: "out", conditions: set(fee)[0].conditions }, { way: "back", conditions: set({ ...fee, fees: [{ amount: 22000, currency: "USD" }] })[0].conditions }], both = { out: "2026-08-10" };
  const cheap = { fare: "other", checkedBy: "Ada", groups: [{ fare: 60000, taxes: [] }] } satisfies Partial<Option>, old = t({ issued: "2025-08-01", out: "2026-07-25" });
  const table: [string, () => ReturnType<typeof run>, (a: Answers) => ReturnType<typeof run>, Record<string, number | "stop">][] = [
    ["which-s0", () => run(t(), two), (a) => run(t(), two, {}, a), { "0": 15000, "1": 9000 }],
    ["combine", () => run(t(), pair, both), (a) => run(t(), pair, both, a), { highest: 22000, sum: 37000 }],
    ["lower", () => run(t(), set(fee), cheap), (a) => run(t(), set(fee), cheap, a), { lost: 15000, refund: 5000, no: "stop" }],
    ["noshow", () => run(missed, set(fee)), (a) => run(missed, set(fee), {}, a), { none: 15000, no: "stop" }],
    ["noshow-with", () => run(missed, set(fee, ns)), (a) => run(missed, set(fee, ns), {}, a), { add: 35000, higher: 20000, only: 20000 }],
    ["validity", () => run(old, set(fee), { out: "2026-08-03" }), (a) => run(old, set(fee), { out: "2026-08-03" }, a), { yes: 15000, no: "stop" }],
    ["advance-2026-08-10", () => run(t(), set(fee, { kind: "advance", days: 90 }), both), (a) => run(t(), set(fee, { kind: "advance", days: 90 }), both, a), { no: 15000, yes: "stop" }],
  ];
  for (const [key, ask, answer, want] of table) {
    const q = ask().asks.find((a) => a.key === key);
    expect([key, q?.choices.map((c) => c.value).sort()]).toEqual([key, Object.keys(want).sort()]);
    for (const [v, w] of Object.entries(want)) { const p = answer({ [key]: v }); expect([key, v, p.state === "stop" ? "stop" : p.total]).toEqual([key, v, w]); }
  }
});
test("a lower fare can leave money over", () => {
  expect(run(t(), set({ ...fee, fees: [{ amount: 2000, currency: "USD" }] }), { fare: "other", checkedBy: "Ada", groups: [{ fare: 60000, taxes: [] }] }, { lower: "refund" })).toMatchObject({ state: "ok", total: 0, back: 8000 });
});
test("less tax is kept by the airline unless somebody says it is given back", () => {
  const tk = t({ groups: [{ kind: "adult", count: 1, fare: 70000, taxes: [{ code: "NG", amount: 5000 }] }] }), o = { groups: [{ fare: 70000, taxes: [{ code: "NG", amount: 3000 }] }] };
  expect(run(tk, set(fee), o).total).toBe(15000);
  expect(run(tk, set(fee), o, { "tax-NG": "back" }).total).toBe(13000);
});
test("a one-way ticket", () => {
  expect(run(t({ back: null }), set(fee), { out: "2026-08-10", back: null })).toMatchObject({ state: "ok", total: 15000 });
});

test("money is exact in every currency we offer", () => {
  for (const c of currencies) for (const n of [0, 1, 999, 1000, 123456789]) expect([c, n, toMinor(plain(n, c), c)]).toEqual([c, n, n]);
  expect([show(1234567, "JPY"), show(1234567, "USD"), show(1234567, "KWD")]).toEqual(["JPY 1,234,567", "USD 12,345.67", "KWD 1,234.567"]);
  expect([toMinor("12.5", "JPY"), toMinor("12.505", "USD"), toMinor("-5", "USD"), toMinor("1e5", "USD")]).toEqual([null, null, null, null]);
  expect([convert({ amount: 10000, currency: "USD" }, "NGN", 1540.25), convert({ amount: 10000, currency: "USD" }, "JPY", 151.255), convert({ amount: 10000, currency: "USD" }, "KWD", 0.30715)]).toEqual([15402500, 15126, 30715]);
});
test("days: month ends, leap years and seasons over New Year", () => {
  expect([addMonths("2026-01-31", 1), addMonths("2027-11-30", 3), addMonths("2026-12-31", 12)]).toEqual(["2026-02-28", "2028-02-29", "2027-12-31"]);
  expect(["2026-12-20", "2027-01-05", "2027-01-06"].map((d) => inRange(d, { from: "12-15", to: "01-05" }))).toEqual([true, true, false]);
  expect([readDay("26AUG27"), readDay("26 AUG"), readDay("AUG 26, 2027"), readDay("32AUG")]).toEqual(["2027-08-26", "08-26", "2027-08-26", null]);
});
