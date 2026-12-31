import type { Answers, Option, Ticket } from "../src/engine/price.ts";
/**
 * 40 tickets worked out by hand. Everything here is made up: the fares, the taxes and the rule texts.
 * `total` is in whole units of the ticket's currency, `stop` is a word that must be in the reason, `ask` is the open question.
 */
export type Case = { name: string; t: Partial<Omit<Ticket, "groups">> & { fare?: number; taxes?: string; people?: [string, number, number, string?][]; flownFare?: number; flownTaxes?: string }; rule: string; back?: string; o: Partial<Omit<Option, "groups">> & { fares?: number[]; taxesNow?: string[] }; answers?: Answers; agency?: number; want: { total: number; back?: number } | { stop: string } | { ask: string } };
const sys = (changes: string, more = "") => `MINIMUM STAY
  TRAVEL FROM LAST STOPOVER MUST COMMENCE NO EARLIER THAN 7
  DAYS AFTER DEPARTURE FROM FARE ORIGIN.
MAXIMUM STAY
  TRAVEL FROM LAST STOPOVER MUST COMMENCE NO LATER THAN 3
  MONTHS AFTER DEPARTURE FROM FARE ORIGIN.
${more}PENALTIES
  CANCELLATIONS
    ANY TIME
      TICKET IS NON-REFUNDABLE.
  CHANGES
${changes}`;
const flat = sys("    ANY TIME\n      CHARGE USD 150.00 FOR REISSUE/REVALIDATION.\n");
const two = sys("    BEFORE DEPARTURE\n      CHARGE USD 100.00 FOR REISSUE.\n    AFTER DEPARTURE\n      CHARGE USD 200.00 FOR REISSUE.\n");
const lost = flat + "         NOTE -\n          IF THE NEW FARE IS LOWER NO REFUND OF THE RESIDUAL.\n";
const sheet = "DATE CHANGE: USD 120 BEFORE DEPARTURE / USD 180 AFTER DEPARTURE + FARE DIFF\nNO SHOW: USD 250\nMIN STAY: 5 DAYS\nMAX STAY: 2 MONTHS\nBLACKOUT: 10DEC26 - 05JAN27\n";
const base = { out: "2026-08-05", back: "2026-08-12", issued: "2026-05-01" };
export const cases: Case[] = [
  // The date rules, on the fare already on the ticket.
  { name: "same fare, later return", t: base, rule: flat, o: { back: "2026-08-26" }, want: { total: 150 } },
  { name: "next fare up", t: base, rule: flat, o: { back: "2026-08-26", fare: "other", checkedBy: "Ada", fares: [960] }, want: { total: 410 } },
  { name: "breaks the minimum stay", t: base, rule: flat, o: { back: "2026-08-11" }, want: { stop: "Too early" } },
  { name: "first day the minimum stay allows", t: { ...base, back: "2026-08-20" }, rule: flat, o: { back: "2026-08-12" }, want: { total: 150 } },
  { name: "last day of the maximum stay", t: base, rule: flat, o: { back: "2026-11-05" }, want: { total: 150 } },
  { name: "one day past the maximum stay", t: base, rule: flat, o: { back: "2026-11-06" }, want: { stop: "Too late" } },
  { name: "maximum stay from the last day of a long month", t: { out: "2026-11-30", back: "2026-12-20", issued: "2026-05-01" }, rule: flat, o: { back: "2027-03-01" }, want: { stop: "28 Feb 2027" } },
  { name: "season on the return", t: base, rule: sys("    ANY TIME\n      CHARGE USD 150.00 FOR REISSUE.\n", "SEASONALITY\n  INBOUND - PERMITTED 01AUG THROUGH 25AUG.\n"), o: { back: "2026-08-26" }, want: { stop: "season" } },
  { name: "season that names no flight", t: base, rule: sys("    ANY TIME\n      CHARGE USD 150.00 FOR REISSUE.\n", "SEASONALITY\n  PERMITTED 01AUG THROUGH 25AUG.\n"), o: { back: "2026-08-26" }, want: { ask: "season" } },
  { name: "season based on the first day, so the return is free", t: base, rule: sys("    ANY TIME\n      CHARGE USD 150.00 FOR REISSUE.\n", "SEASONALITY\n  PERMITTED 01AUG THROUGH 25AUG.\n  SEASON IS BASED ON DATE OF ORIGIN.\n"), o: { back: "2026-08-26" }, want: { total: 150 } },
  { name: "blackout over New Year", t: { out: "2026-12-01", back: "2026-12-08", issued: "2026-09-01" }, rule: sys("    ANY TIME\n      CHARGE USD 150.00 FOR REISSUE.\n", "BLACKOUT DATES\n  TRAVEL IS NOT PERMITTED 15DEC THROUGH 05JAN.\n"), o: { back: "2027-01-03" }, want: { stop: "blackout" } },
  { name: "day after the blackout", t: { out: "2026-12-01", back: "2026-12-08", issued: "2026-09-01" }, rule: sys("    ANY TIME\n      CHARGE USD 150.00 FOR REISSUE.\n", "BLACKOUT DATES\n  TRAVEL IS NOT PERMITTED 15DEC THROUGH 05JAN.\n"), o: { back: "2027-01-06" }, want: { total: 150 } },
  { name: "return on a day the fare doesn't allow", t: base, rule: sys("    ANY TIME\n      CHARGE USD 150.00 FOR REISSUE.\n", "DAY/TIME\n  INBOUND - PERMITTED MON THROUGH THU.\n"), o: { back: "2026-08-22" }, want: { stop: "Saturday" } },
  { name: "minimum stay by the first Sunday", t: { ...base, back: "2026-08-20" }, rule: "MINIMUM STAY\n  TRAVEL FROM LAST STOPOVER MUST COMMENCE NO EARLIER THAN THE\n  FIRST SUN AFTER DEPARTURE FROM FARE ORIGIN.\nPENALTIES\n  CHANGES\n    ANY TIME\n      CHARGE USD 150.00 FOR REISSUE.\n", o: { back: "2026-08-08" }, want: { stop: "9 Aug 2026" } },
  { name: "ticket a year old, text silent", t: { ...base, issued: "2025-08-01", out: "2026-07-25" }, rule: "PENALTIES\n  CHANGES\n    ANY TIME\n      CHARGE USD 150.00 FOR REISSUE.\n", o: { out: "2026-08-03", back: "2026-08-20" }, want: { ask: "validity" } },
  // Before and after the first flight.
  { name: "fee before departure", t: base, rule: two, o: { back: "2026-08-26" }, want: { total: 100 } },
  { name: "fee after departure", t: { ...base, flown: true }, rule: two, o: { back: "2026-08-26" }, want: { total: 200 } },
  { name: "no changes after departure", t: { ...base, flown: true }, rule: sys("    BEFORE DEPARTURE\n      CHARGE USD 100.00 FOR REISSUE.\n    AFTER DEPARTURE\n      CHANGES NOT PERMITTED.\n"), o: { back: "2026-08-26" }, want: { stop: "after the first flight" } },
  { name: "text only covers before departure", t: { ...base, flown: true }, rule: sys("    BEFORE DEPARTURE\n      CHARGE USD 100.00 FOR REISSUE.\n"), o: { back: "2026-08-26" }, want: { ask: "fee-s0" } },
  { name: "flown part kept, rest priced again", t: { ...base, flown: true, fare: 700, flownFare: 350, taxes: "YQ 120 BD 10", flownTaxes: "YQ 60 BD 10" }, rule: two, o: { back: "2026-08-26", fare: "other", covers: "rest", checkedBy: "Ada", fares: [435], taxesNow: ["YQ 70"] }, want: { total: 295 } },
  { name: "whole journey priced again after the first flight", t: { ...base, flown: true, fare: 540 }, rule: two, o: { back: "2026-08-26", fare: "other", covers: "whole", checkedBy: "Ada", fares: [610] }, want: { total: 270 } },
  { name: "per direction, both flights move", t: base, rule: sys("    ANY TIME\n      PER DIRECTION CHARGE USD 75.00 FOR REISSUE.\n"), o: { out: "2026-08-10", back: "2026-08-26" }, want: { total: 150 } },
  { name: "per direction, one flight moves", t: base, rule: sys("    ANY TIME\n      PER DIRECTION CHARGE USD 75.00 FOR REISSUE.\n"), o: { back: "2026-08-26" }, want: { total: 75 } },
  { name: "free changes", t: base, rule: sys("    ANY TIME\n      CHANGES PERMITTED.\n"), o: { back: "2026-08-26" }, want: { total: 0 } },
  // A lower new fare.
  { name: "lower fare, rest lost", t: base, rule: lost, o: { back: "2026-08-26", fare: "other", checkedBy: "Ada", fares: [600] }, want: { total: 150 } },
  { name: "lower fare, text silent", t: base, rule: flat, o: { back: "2026-08-26", fare: "other", checkedBy: "Ada", fares: [600] }, want: { ask: "lower" } },
  { name: "lower fare counts toward the fee", t: base, rule: flat, answers: { lower: "refund" }, o: { back: "2026-08-26", fare: "other", checkedBy: "Ada", fares: [600] }, want: { total: 50 } },
  { name: "only equal or higher fares", t: base, rule: flat + "         NOTE -\n          THE NEW FARE MUST BE EQUAL OR HIGHER THAN THE PREVIOUS FARE.\n", o: { back: "2026-08-26", fare: "other", checkedBy: "Ada", fares: [600] }, want: { stop: "lower" } },
  // No-show.
  { name: "no-show fee on top", t: { ...base, noShow: true }, rule: flat + "    CHARGE USD 200.00 FOR NO-SHOW.\n         NOTE -\n          THE CHANGE FEE APPLIES IN ADDITION TO THE NO-SHOW FEE.\n", o: { out: "2026-08-10", back: "2026-08-26" }, want: { total: 350 } },
  { name: "no-show, higher of the two", t: { ...base, noShow: true }, rule: flat + "    CHARGE USD 200.00 FOR NO-SHOW.\n         NOTE -\n          NO-SHOW FEE OR CHANGE FEE WHICHEVER IS HIGHER.\n", o: { out: "2026-08-10", back: "2026-08-26" }, want: { total: 200 } },
  { name: "no-show, text doesn't say how fees go together", t: { ...base, noShow: true }, rule: sheet, o: { out: "2026-08-10", back: "2026-08-26" }, want: { ask: "noshow-with" } },
  { name: "no changes after a no-show", t: { ...base, noShow: true }, rule: flat + "         NOTE -\n          CHANGES NOT PERMITTED IN CASE OF NO-SHOW.\n", o: { out: "2026-08-10", back: "2026-08-26" }, want: { stop: "show up" } },
  // A consolidator's short lines.
  { name: "consolidator sheet, before departure", t: base, rule: sheet, o: { back: "2026-08-26" }, want: { total: 120 } },
  { name: "consolidator sheet, minimum stay", t: base, rule: sheet, o: { back: "2026-08-09" }, want: { stop: "Too early" } },
  // Families, taxes, currencies and two fares.
  { name: "two adults, a child and an infant", t: { ...base, people: [["adult", 2, 700], ["child", 1, 525], ["infant", 1, 70]] }, rule: flat + "         NOTE -\n          INFANT FREE OF CHARGE.\n", o: { back: "2026-08-26", fare: "other", checkedBy: "Ada", fares: [800, 600, 80] }, want: { total: 735 } },
  { name: "child discount with no figure", t: { ...base, people: [["adult", 1, 700], ["child", 1, 525]] }, rule: flat + "         NOTE -\n          CHILD DISCOUNT APPLIES.\n", o: { back: "2026-08-26" }, want: { ask: "child-fee" } },
  { name: "one tax up, one down, our fee added", t: { ...base, taxes: "YQ 300 US 44.40 NG 50" }, rule: flat, agency: 35, o: { back: "2026-08-26", taxesNow: ["YQ 320 US 44.40 NG 30"] }, want: { total: 205 } },
  { name: "fee in another currency", t: { ...base, currency: "GBP" }, rule: flat, answers: { "rate-USD": "0.8" }, o: { back: "2026-08-26" }, want: { total: 120 } },
  { name: "two fares, highest fee", t: base, rule: sys("    ANY TIME\n      CHARGE USD 150.00 FOR REISSUE.\n         NOTE -\n          CHARGE THE HIGHEST FEE OF ALL CHANGED FARE COMPONENTS.\n"), back: sys("    ANY TIME\n      CHARGE USD 220.00 FOR REISSUE.\n"), o: { out: "2026-08-10", back: "2026-08-26" }, want: { total: 220 } },
  { name: "two fares, only the return moves", t: base, rule: sys("    ANY TIME\n      CHARGE USD 150.00 FOR REISSUE.\n"), back: sys("    ANY TIME\n      CHARGE USD 220.00 FOR REISSUE.\n"), o: { back: "2026-08-26" }, want: { total: 220 } },
];
