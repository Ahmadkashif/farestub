import { addDays, type Day, months, pretty, weekday } from "@/engine/days";
import { show, toMinor } from "@/engine/money";
import { price, type Ticket } from "@/engine/price";
import { readRules } from "@/engine/read";

/** The made-up ticket on the home page. Every square of the calendar is priced by the same engine the agencies use. */
export const demoRule = `MINIMUM STAY
  TRAVEL FROM LAST STOPOVER MUST COMMENCE NO EARLIER THAN 7 DAYS
  AFTER DEPARTURE FROM FARE ORIGIN.
MAXIMUM STAY
  TRAVEL FROM LAST STOPOVER MUST COMMENCE NO LATER THAN 3 MONTHS
  AFTER DEPARTURE FROM FARE ORIGIN.
BLACKOUT DATES
  TRAVEL IS NOT PERMITTED 28AUG27 THROUGH 31AUG27.
PENALTIES
  CHANGES
    ANY TIME
      CHARGE USD 150.00 FOR REISSUE/REVALIDATION.`;
const usd = (t: string) => toMinor(t, "USD")!, taxes = [{ code: "YQ", amount: usd("300") }, { code: "US", amount: usd("44.40") }];
export const demoTicket: Ticket = { currency: "USD", issued: "2027-05-14", out: "2027-08-05", back: "2027-08-12", flown: false, noShow: false, groups: [{ kind: "adult", count: 1, fare: usd("700"), taxes }] };
/** What the made-up airline still sells: 0 is the same fare, anything else is a dearer one. */
const more: Record<number, number> = { 13: 90, 14: 260, 15: 260, 18: 0, 20: 90, 21: 260, 22: 260, 24: 90, 27: 90 };
export type DemoDay = { n: number; date: Day; name: string; tone: "past" | "out" | "ticket" | "go" | "stop"; short: string; total: string; why: string; quote: string; steps: [string, string][] };
export function demoMonth(): { blanks: number; days: DemoDay[] } {
  const sets = [{ way: "both" as const, conditions: readRules(demoRule).conditions }], first = "2027-08-01";
  const names = "Sunday Monday Tuesday Wednesday Thursday Friday Saturday".split(" ");
  const days = Array.from({ length: 31 }, (_, i): DemoDay => {
    const n = i + 1, date = addDays(first, i), base = { n, date, name: `${names[weekday(date)]} ${n} August`, short: "", total: "", why: "", quote: "", steps: [] as [string, string][] };
    if (date < demoTicket.out) return { ...base, tone: "past" };
    if (date === demoTicket.out) return { ...base, tone: "out", total: "The way out", why: "They leave on this day. Pick a day to come back." };
    if (date === demoTicket.back) return { ...base, tone: "ticket", total: "On the ticket", why: "This is the return they bought." };
    const extra = more[n] ?? 0, p = price(demoTicket, sets, { out: demoTicket.out, back: date, fare: extra ? "other" : "same", covers: "whole", groups: [{ fare: usd("700") + usd(String(extra)), taxes }], ...(extra ? { rules: sets[0].conditions } : {}) }, { today: "2027-07-01", agencyFee: usd("35"), answers: {} });
    if (p.state === "stop") return { ...base, tone: "stop", total: "Not allowed", why: p.stops[0].why, quote: p.stops[0].quote };
    return { ...base, tone: "go", short: String(p.total / 100), total: show(p.total, "USD"), why: extra ? "The same fare is sold out that day." : "The same fare is still for sale.", quote: "CHARGE USD 150.00 FOR REISSUE/REVALIDATION", steps: p.groups[0].steps.map((s) => [s.label, show(s.amount, "USD")]) };
  });
  return { blanks: weekday(first), days };
}
export { months, pretty };
