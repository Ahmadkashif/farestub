import { describe, expect, test } from "vitest";
import { price, type Ticket } from "@/engine/price";
import { type Condition, readRules, type Say } from "@/engine/read";
import { saying } from "@/product/say";

/** A sentence counts as read only when every condition in it was used. Otherwise a person gets the whole sentence. */
const fee = "PENALTIES\n  CHANGES\n    ANY TIME\n      CHARGE USD 150.00 FOR REISSUE.\n";
const rule = (part: string, sentence: string) => `${part}\n  ${sentence}.\n${fee}`;
const dates = (cs: Condition[]) => cs.filter((c) => c.kind !== "change").map(({ id: _i, quote: _q, ...x }) => x as Say);
const back = (part: string, sentence: string) => { const r = readRules(rule(part, sentence)); expect([sentence, dates(r.conditions), r.unread.map((u) => u.quote)]).toEqual([sentence, [], [sentence]]); };
const read = (part: string, sentence: string, want: Say) => { const r = readRules(rule(part, sentence)); expect([sentence, dates(r.conditions), r.unread]).toEqual([sentence, [want], []]); };
const ways = ["", "OUTBOUND - ", "INBOUND - "], verbs = ["PERMITTED", "TRAVEL IS PERMITTED", "TRAVEL IS NOT PERMITTED", "NOT ALLOWED"];
const weekdaysIn = ["ON FRIDAYS", "ON FRIDAYS AND SUNDAYS", "MON THROUGH THU", "FRI/SAT/SUN"], times = ["IN DECEMBER", "IN DEC", "IN DECEMBER AND JANUARY", "DURING MAY", "FROM 01DEC27 THROUGH 31DEC27", "01DEC THROUGH 31DEC", "BETWEEN 24 DEC 27 AND 04 JAN 28", "ON/AFTER 01DEC27"];

describe("weekdays together with a month or dates go back to a person", () => {
  test("the three sentences under DAY/TIME", () => {
    back("DAY/TIME", "INBOUND - TRAVEL IS NOT PERMITTED ON FRIDAYS AND SUNDAYS IN DECEMBER");
    back("DAY/TIME", "PERMITTED MON THROUGH THU IN DECEMBER");
    back("DAY/TIME", "TRAVEL IS NOT PERMITTED ON FRIDAYS FROM 01DEC27 THROUGH 31DEC27");
  });
  test("the sentence under BLACKOUT DATES and SEASONALITY", () => {
    for (const p of ["BLACKOUT DATES", "SEASONALITY"]) back(p, "TRAVEL IS NOT PERMITTED ON FRIDAYS FROM 01DEC27 THROUGH 31DEC27");
  });
  test.each(["DAY/TIME", "BLACKOUT DATES", "SEASONALITY", "TRAVEL RESTRICTIONS"])("every way, verb, weekday and time under %s, in both orders", (part) => {
    for (const w of ways) for (const v of verbs) for (const d of weekdaysIn) for (const t of times) { back(part, `${w}${v} ${d} ${t}`); back(part, `${w}${v} ${t} ${d}`); }
  });
  test("the same words on a consolidator's sheet, on one line or two", () => {
    for (const t of ["DAY/TIME: NOT PERMITTED ON FRIDAYS IN DECEMBER", "BLACKOUT: FRIDAYS 01DEC27 - 31DEC27", "SEASON: 01DEC27 - 31DEC27 MON THROUGH THU"]) expect([t, readRules(t).conditions, readRules(t).unread.map((u) => u.quote)]).toEqual([t, [], [t]]);
    for (const t of ["DAY/TIME: NOT PERMITTED ON FRIDAYS\nIN DECEMBER", "DAY/TIME\n  NOT PERMITTED ON FRIDAYS IN\n  DECEMBER", "BLACKOUT: 01DEC27 THROUGH 31DEC27\nON FRIDAYS", "DAY/TIME\n  TRAVEL IS NOT PERMITTED ON FRIDAYS AND\n  SUNDAYS FROM 01DEC27 THROUGH\n  31DEC27"]) { const r = readRules(t); expect([t, r.conditions, r.unread.length]).toEqual([t, [], 1]); }
  });
  test("a point after a short weekday does not cut the sentence", () => {
    const r = readRules(rule("DAY/TIME", "TRAVEL IS NOT PERMITTED ON FRI. AND SUN. IN DEC"));
    expect([dates(r.conditions), r.unread.map((u) => u.quote)]).toEqual([[], ["TRAVEL IS NOT PERMITTED ON FRI. AND SUN. IN DEC"]]);
  });
});
test("any other condition that was not used sends the sentence back too", () => {
  for (const s of ["PERMITTED MON THROUGH WED AND FRI", "OUTBOUND PERMITTED MON THROUGH THU AND INBOUND PERMITTED FRI THROUGH SUN", "PERMITTED MON THROUGH THU NOT PERMITTED FRI", "NO DAY RESTRICTIONS IN DECEMBER", "ANY DAY FROM 01DEC27 THROUGH 31DEC27", "PERMITTED MON THROUGH THU FOR TRAVEL TO LONDON"]) back("DAY/TIME", s);
  for (const s of ["NOT PERMITTED 15DEC27 THROUGH 05JAN28 AND 14FEB28", "NO BLACKOUT DATES APPLY IN DECEMBER", "NOT PERMITTED 15DEC27 THROUGH 05JAN28 AND IN JULY", "TRAVEL IS PERMITTED 01DEC27 THROUGH 31DEC27"]) back("BLACKOUT DATES", s);
});
test("a sentence with one kind of condition is read as before", () => {
  const all = [0, 1, 2, 3, 4, 5, 6];
  read("DAY/TIME", "INBOUND - TRAVEL IS NOT PERMITTED ON FRIDAYS AND SUNDAYS", { kind: "days", days: all.filter((x) => x !== 5 && x !== 0), way: "back" });
  read("DAY/TIME", "OUTBOUND - PERMITTED THU THROUGH SAT ON EACH TRANSATLANTIC SECTOR", { kind: "days", days: [4, 5, 6], way: "out" });
  read("DAY/TIME", "TRAVEL IS ONLY VALID ON MONDAYS, TUESDAYS, WEDNESDAYS AND THURSDAYS IN EACH DIRECTION", { kind: "days", days: [1, 2, 3, 4], way: "both" });
  read("DAY/TIME", "NO DAY/TIME TRAVEL RESTRICTIONS APPLY", { kind: "none", of: "days" });
  read("BLACKOUT DATES", "INBOUND - TRAVEL IS NOT PERMITTED FROM 01DEC27 THROUGH 31DEC27", { kind: "blackout", ranges: [{ from: "2027-12-01", to: "2027-12-31" }], way: "back" });
  read("BLACKOUT DATES", "NO TRAVEL BETWEEN 24DEC27 AND 04JAN28 OR 01APR28 THROUGH 05APR28", { kind: "blackout", ranges: [{ from: "2027-12-24", to: "2028-01-04" }, { from: "2028-04-01", to: "2028-04-05" }], way: "both" });
  read("SEASONALITY", "PERMITTED 27MAY THROUGH 13AUG FOR EACH TRANSATLANTIC SECTOR", { kind: "season", ranges: [{ from: "05-27", to: "08-13" }], way: "both" });
  read("SEASONALITY", "ORIGINATING FRANCE - PERMITTED 01JAN THROUGH 25JUN OR 01NOV THROUGH 10DEC ON THE FIRST INTERNATIONAL SECTOR", { kind: "season", ranges: [{ from: "01-01", to: "06-25" }, { from: "11-01", to: "12-10" }], way: "out" });
  read("TRAVEL RESTRICTIONS", "TRAVEL MAY COMMENCE ON/AFTER 01MAY27 AND ON/BEFORE 30SEP27", { kind: "travel", from: "2027-05-01", until: "2027-09-30" });
});
test("no date is refused on half a sentence", () => {
  const t: Ticket = { currency: "USD", issued: "2027-05-01", out: "2027-11-20", back: "2027-11-27", flown: false, noShow: false, groups: [{ kind: "adult", count: 1, fare: 70000, taxes: [] }] };
  const on = (text: string, day: string) => price(t, [{ way: "both", conditions: readRules(text).conditions }], { out: t.out, back: day, fare: "same", covers: "whole", groups: [{ fare: 70000, taxes: [] }] }, { today: "2027-06-01", agencyFee: 0, answers: {} });
  // Friday November 26 lies outside December. Wednesday December 1 is no Friday. Both were refused before.
  expect(on(rule("DAY/TIME", "INBOUND - TRAVEL IS NOT PERMITTED ON FRIDAYS AND SUNDAYS IN DECEMBER"), "2027-11-26")).toMatchObject({ state: "ok", total: 15000 });
  expect(on(rule("BLACKOUT DATES", "TRAVEL IS NOT PERMITTED ON FRIDAYS FROM 01DEC27 THROUGH 31DEC27"), "2027-12-01")).toMatchObject({ state: "ok", total: 15000 });
  expect(on(rule("BLACKOUT DATES", "TRAVEL IS NOT PERMITTED FROM 01DEC27 THROUGH 31DEC27"), "2027-12-01")).toMatchObject({ state: "stop" });
});
describe("two weekdays joined by a dash, two single days, and travel that is not allowed", () => {
  const names = "SUN MON TUE WED THU FRI SAT".split(" ");
  test("every pair of weekdays reads the same with and without spaces", () => {
    for (const [i, a] of names.entries()) for (const [k, b] of names.entries()) {
      if (i === k) continue;
      const days = names.flatMap((_, d) => ((d - i + 7) % 7 <= (k - i + 7) % 7 ? [d] : []));
      for (const s of [`PERMITTED ${a}-${b}`, `PERMITTED ${a} - ${b}`, `PERMITTED ${a}- ${b}`, `PERMITTED ${a} THROUGH ${b}`]) read("DAY/TIME", s, { kind: "days", days, way: "unsaid" });
      read("DAY/TIME", `INBOUND - NOT PERMITTED ${a}-${b}`, { kind: "days", days: [0, 1, 2, 3, 4, 5, 6].filter((d) => !days.includes(d)), way: "back" });
    }
    read("DAY/TIME", "PERMITTED MONDAY-THURSDAY", { kind: "days", days: [1, 2, 3, 4], way: "unsaid" });
    expect(dates(readRules("DAYS: MON-THU").conditions)).toEqual([{ kind: "days", days: [1, 2, 3, 4], way: "unsaid" }]);
    for (const s of ["PERMITTED MON-WED-FRI", "PERMITTED MON-THU AND SAT", "PERMITTED MON-THU IN DECEMBER"]) back("DAY/TIME", s);
  });
  const two = (a: string, b: string) => [{ from: a, to: a }, { from: b, to: b }];
  test("on one day and on another day is not a period", () => {
    read("BLACKOUT DATES", "TRAVEL IS NOT PERMITTED ON 24DEC27 AND 31DEC27", { kind: "blackout", ranges: two("2027-12-24", "2027-12-31"), way: "both" });
    read("BLACKOUT DATES", "INBOUND - NO TRAVEL ON 24DEC AND 31DEC", { kind: "blackout", ranges: two("12-24", "12-31"), way: "back" });
    read("SEASONALITY", "OUTBOUND - PERMITTED ON DEC 24, 2027 AND DEC 31, 2027", { kind: "season", ranges: two("2027-12-24", "2027-12-31"), way: "out" });
    for (const p of ["BLACKOUT DATES", "SEASONALITY"]) for (const s of ["NOT PERMITTED 24DEC27 AND 31DEC27", "NOT PERMITTED FROM 24DEC27 AND 31DEC27", "NOT PERMITTED ON 24DEC AND 31DEC27", "NOT PERMITTED ON 24DEC27 AND 25DEC27 AND 31DEC27", "NOT PERMITTED ON 24DEC27, 25DEC27 AND 31DEC27", "NOT PERMITTED ON 24DEC27 AND 31DEC27 THROUGH 02JAN28", "NOT PERMITTED ON 24DEC27 THROUGH 26DEC27 AND 31DEC27"]) back(p, s);
    for (const s of ["VALID FOR TRAVEL ON 24DEC27 AND 31DEC27", "VALID FOR TRAVEL 24DEC27 AND 31DEC27"]) back("TRAVEL RESTRICTIONS", s);
    read("BLACKOUT DATES", "NOT PERMITTED BETWEEN 24DEC27 AND 31DEC27", { kind: "blackout", ranges: [{ from: "2027-12-24", to: "2027-12-31" }], way: "both" });
    read("TRAVEL RESTRICTIONS", "VALID FOR TRAVEL BETWEEN 24DEC27 AND 31DEC27", { kind: "travel", from: "2027-12-24", until: "2027-12-31" });
  });
  test("travel that is not allowed is never the allowed period", () => {
    for (const no of ["TRAVEL IS NOT PERMITTED", "NOT ALLOWED", "TRAVEL NOT VALID", "NO TRAVEL", "NO TRAVEL PERMITTED", "TRAVEL IS PROHIBITED", "TRAVEL PROHIBITED", "OUTBOUND TRAVEL IS NOT PERMITTED", "NO INBOUND TRAVEL", "NO DEPARTURES"]) {
      for (const t of ["01DEC27 THROUGH 31DEC27", "FROM 01DEC27 THROUGH 31DEC27", "BETWEEN 01DEC27 AND 31DEC27", "ON/AFTER 01DEC27 AND ON/BEFORE 31DEC27", "UNTIL 01DEC27", "ON/AFTER 01DEC27", "FROM 01DEC27"]) back("TRAVEL RESTRICTIONS", `${no} ${t}`);
      for (const p of ["BLACKOUT DATES", "SEASONALITY"]) expect([no, p, dates(readRules(rule(p, `${no} 01DEC27 THROUGH 31DEC27`)).conditions).filter((c) => c.kind !== "blackout")]).toEqual([no, p, []]);
      expect([no, dates(readRules(rule("DAY/TIME", `${no} ON FRIDAYS`)).conditions).filter((c) => c.kind !== "days" || c.days.includes(5))]).toEqual([no, []]);
      back("DAY/TIME", `${no} ANY DAY`); back("SEASONALITY", `${no} ALL YEAR`);
    }
    back("TRAVEL RESTRICTIONS", "01DEC27 THROUGH 31DEC27 TRAVEL IS PROHIBITED");
    read("TRAVEL RESTRICTIONS", "TRAVEL MUST BE COMPLETED NO LATER THAN 31DEC27", { kind: "travel", until: "2027-12-31" });
    read("TRAVEL RESTRICTIONS", "NO TRAVEL DATE RESTRICTIONS APPLY", { kind: "none", of: "travel" });
  });
  test("the days between two single days stay open", () => {
    const t: Ticket = { currency: "USD", issued: "2027-05-01", out: "2027-11-20", back: "2027-11-27", flown: false, noShow: false, groups: [{ kind: "adult", count: 1, fare: 70000, taxes: [] }] };
    const sets = [{ way: "both" as const, conditions: readRules(rule("BLACKOUT DATES", "TRAVEL IS NOT PERMITTED ON 24DEC27 AND 31DEC27")).conditions }];
    const on = (day: string) => price(t, sets, { out: t.out, back: day, fare: "same", covers: "whole", groups: [{ fare: 70000, taxes: [] }] }, { today: "2027-06-01", agencyFee: 0, answers: {} }).state;
    expect(["2027-12-23", "2027-12-24", "2027-12-27", "2027-12-31", "2028-01-01"].map(on)).toEqual(["ok", "stop", "ok", "stop", "ok"]);
    expect(saying(sets[0].conditions[0])).toEqual({ name: "Blackout", text: "No travel 24 Dec 2027, 31 Dec 2027" });
  });
});
