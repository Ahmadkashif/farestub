import { expect, test } from "vitest";
import { amounts, type Condition, readRules, type Say } from "@/engine/read";

const said = (t: string) => readRules(t).conditions.map(({ id: _i, quote: _q, ...x }) => x as Say);
const one = (t: string, kind: Condition["kind"]) => said(t).filter((c) => c.kind === kind);

test("the fee before and after departure, in the reservation system's words", () => {
  const t = "PENALTIES\n  CHANGES\n    BEFORE DEPARTURE\n      CHARGE USD 100.00 FOR REISSUE/\n      REVALIDATION.\n    AFTER DEPARTURE\n      CHANGES NOT PERMITTED.\n";
  expect(said(t)).toEqual([{ kind: "change", when: "before", allowed: true, fees: [{ amount: 10000, currency: "USD" }], per: "unsaid" }, { kind: "change", when: "after", allowed: false, fees: [], per: "unsaid" }]);
  expect(readRules(t).conditions[0].quote).toBe("BEFORE DEPARTURE\nCHARGE USD 100.00 FOR REISSUE/\nREVALIDATION");
});
test("a cancellation fee is never read as a change fee", () => {
  const r = readRules("CANCELLATIONS\n  BEFORE DEPARTURE\n    CHARGE AED 200.00 FOR CANCEL/REFUND.\n    CHARGE AED 400.00 FOR NO-SHOW.\n");
  expect(r.conditions.filter((c) => c.kind === "change")).toEqual([]);
  expect(r.refunds.join(" ")).toContain("AED 200.00");
});
test("a consolidator's short lines", () => {
  const r = readRules("DATE CHANGE: USD 120 BEFORE DEPARTURE / USD 180 AFTER DEPARTURE + FARE DIFF\nNO SHOW: USD 250\nMIN STAY: 5 DAYS\nMAX STAY: 2 MONTHS\nREFUND: NOT ALLOWED\n");
  expect(r.unread).toEqual([]);
  expect(r.conditions.map((c) => c.kind)).toEqual(["change", "change", "difference", "noshow", "min", "max"]);
  expect(r.refunds).toEqual(["REFUND: NOT ALLOWED"]);
});
test("what isn't read is listed, never dropped", () => {
  // A sheet line that starts like a heading, a sentence about changes in another part, and an amount beside another fact.
  expect(readRules("BOOKING CLASS MUST STAY THE SAME OR HIGHER FOR DATE CHANGE\nMIN STAY: 5 DAYS").unread.map((u) => u.quote)).toEqual(["BOOKING CLASS MUST STAY THE SAME OR HIGHER FOR DATE CHANGE"]);
  expect(readRules("PENALTIES\n  CHANGES PERMITTED.\nSURCHARGES\n  A SURCHARGE OF USD 40.00 APPLIES TO ANY CHANGE.\n").unread).toMatchObject([{ about: "change" }]);
  expect(readRules("PENALTIES\n  CHANGES\n    CHARGE EUR 150.00 OR HIGHEST FEE OF ALL CHANGED FARE COMPONENTS WHEN DOMESTIC.\n").unread[0].quote).toContain("EUR 150.00");
  expect(readRules("PENALTIES\n  CHANGES\n    NAME CHANGES ARE NOT PERMITTED ON THIS FARE.\n").conditions).toEqual([]);
  expect(readRules("SEASONALITY\n  PERMITTED 01AUG THROUGH 25AUG IF BOOKED IN Q.\n").unread).toMatchObject([{ about: "season" }]);
});
test("the same sentence twice is settled once", () => {
  expect(readRules("PENALTIES\n  CHANGES PERMITTED.\n  UPGRADES TO A CLASS ARE CHANGES.\n  CHANGES PERMITTED.\n  UPGRADES TO A CLASS ARE CHANGES.\n").unread).toHaveLength(1);
});
test("stay, season, blackout, days and travel dates", () => {
  expect(one("MINIMUM STAY\n  TRAVEL FROM LAST STOPOVER MUST COMMENCE NO EARLIER THAN THE FIRST SUN AFTER DEPARTURE FROM FARE ORIGIN.\n", "min")).toEqual([{ kind: "min", stay: [{ n: 0, unit: "weekday", from: "departure" }] }]);
  expect(one("MAXIMUM STAY\n  TRAVEL MUST COMMENCE NO LATER THAN 3 MONTHS AFTER DEPARTURE.\n", "max")).toEqual([{ kind: "max", stay: { n: 3, unit: "month", from: "departure" } }]);
  expect(one("BLACKOUT DATES\n  TRAVEL IS NOT PERMITTED 15DEC26 THROUGH 05JAN27.\n", "blackout")).toEqual([{ kind: "blackout", ranges: [{ from: "2026-12-15", to: "2027-01-05" }], way: "both" }]);
  expect(one("SEASONALITY\n  OUTBOUND - PERMITTED 01AUG THROUGH 25AUG.\n", "season")).toEqual([{ kind: "season", ranges: [{ from: "08-01", to: "08-25" }], way: "out" }]);
  expect(one("DAY/TIME\n  INBOUND - PERMITTED FRI THROUGH MON.\n", "days")).toEqual([{ kind: "days", days: [0, 1, 5, 6], way: "back" }]);
  expect(one("TRAVEL RESTRICTIONS\n  VALID FOR TRAVEL ON/AFTER 01MAY26 AND ON/BEFORE 30SEP26.\n", "travel")).toEqual([{ kind: "travel", from: "2026-05-01", until: "2026-09-30" }]);
  expect(one("ADVANCE RESERVATIONS/TICKETING\n  RESERVATIONS REQUIRED AT LEAST 14 DAYS BEFORE DEPARTURE.\n", "advance")).toEqual([{ kind: "advance", days: 14 }]);
  expect(said("SEASONALITY\n  NO SEASONAL TRAVEL RESTRICTIONS APPLY.\nBLACKOUT DATES\n  NO BLACKOUT DATES APPLY.\n")).toEqual([{ kind: "none", of: "season" }, { kind: "none", of: "blackout" }]);
});
test("no-show, lower fare, children and which fares to use", () => {
  const p = (s: string) => said(`PENALTIES\n  CHANGES\n    ANY TIME\n      CHARGE USD 50.00 FOR REISSUE.\n         NOTE -\n          ${s}.\n`).slice(1);
  expect(p("NO-SHOW FEE OR CHANGE FEE WHICHEVER IS HIGHER")).toEqual([{ kind: "noshow-with", how: "higher" }]);
  expect(p("IF THE NEW FARE IS LOWER NO REFUND OF THE RESIDUAL")).toEqual([{ kind: "lower", result: "lost" }]);
  expect(p("THE NEW FARE MUST BE EQUAL OR HIGHER THAN THE PREVIOUS FARE")).toEqual([{ kind: "lower", result: "no" }]);
  expect(p("INFANTS WITHOUT A SEAT ARE NOT CHARGED THE FEE")).toEqual([{ kind: "child", who: "infant", free: true }]);
  expect(p("BEFORE DEPARTURE REPRICE USING CURRENT FARES")).toEqual([{ kind: "reprice", when: "before", fares: "today" }]);
  expect(p("CHANGES MUST BE WITHIN TICKET VALIDITY")).toEqual([{ kind: "validity", months: 12 }]);
});
test("amounts in every way they are written", () => {
  expect(amounts("CHARGE USD 1,250.50 OR JPY 20000 OR 75.00 EUR OR £40")).toEqual([{ amount: 125050, currency: "USD" }, { amount: 20000, currency: "JPY" }, { amount: 7500, currency: "EUR" }, { amount: 4000, currency: "GBP" }]);
  expect(amounts("KWD 25.500")).toEqual([{ amount: 25500, currency: "KWD" }]);
});
test("text that is no rule gives nothing, and a huge text is quick", () => {
  expect(readRules("").conditions).toEqual([]);
  const at = performance.now();
  readRules("PENALTIES\n" + "CHANGES PERMITTED 01AUG THROUGH ".repeat(1900));
  readRules("A".repeat(60_000)); readRules("1 ".repeat(30_000)); readRules(" \n".repeat(30_000));
  expect(performance.now() - at).toBeLessThan(3000);
});
