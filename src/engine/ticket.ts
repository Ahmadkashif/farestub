import { type Day, readDay } from "./days.ts";
import { currencies, plain, toMinor } from "./money.ts";
import type { Tax } from "./price.ts";

/** What a pasted ticket says. A gap stays a gap: the agent fills it in. */
export type TicketText = { currency?: string; fare?: number; taxes: Tax[]; issued?: Day; out?: Day; back?: Day; flown: boolean; from?: string; to?: string; airline?: string; surname?: string; number?: string };
const cur = `(${currencies.join("|")})`, sum = String.raw`(\d[\d,]*(?:\.\d+)?)`;

/** Reads the ticket display of a reservation system, or an itinerary receipt. */
export function readTicket(text: string): TicketText {
  const s = text.toUpperCase().replace(/\r/g, "").replace(/[\t\u00a0]/g, " "), r: TicketText = { taxes: [], flown: false };
  // An equivalent fare is what was paid when the fare was filed in another currency.
  const fare = new RegExp(String.raw`\bEQUIV(?:ALENT)?(?: FARE)?(?: PAID)?\W*${cur} *${sum}`).exec(s) ?? new RegExp(String.raw`\b(?:BASE )?FARE\b\W*(?:F\b\W*)?${cur} *${sum}`).exec(s);
  if (fare) { r.currency = fare[1]; const a = toMinor(fare[2], fare[1]); if (a !== null) r.fare = a; }
  const c = r.currency;
  if (c) for (const l of s.split("\n")) {
    if (!/\bTAX(ES)?\b|^\s*(TX|T-)/.test(l) || /TOTAL ?TAX/.test(l)) continue;
    for (const m of l.matchAll(/(?<![\d.,])(\d[\d,]*(?:\.\d+)?) ?([A-Z][A-Z0-9]|[0-9][A-Z])\b|\b([A-Z][A-Z0-9]|[0-9][A-Z]) ?(\d[\d,]*\.\d+)/g)) {
      const amount = toMinor(m[1] ?? m[4], c), code = m[2] ?? m[3];
      if (amount !== null) r.taxes.push({ code, amount });
    }
  }
  const issued = /(?:DOI|DATE OF ISSUE|ISSUED?(?: ON| DATE)?|ISSUE DATE)\W*(\d{1,2} ?[A-Z]{3} ?(?:20)?\d\d)\b/.exec(s), day = issued && readDay(issued[1]);
  if (day?.length === 10) r.issued = day;
  // Flights: two airports and a day on one line.
  const flights: { from: string; to: string; day: Day; used: boolean; airline?: string }[] = [];
  for (const l of s.split("\n")) {
    const d = /\b(\d{1,2}(?:JAN|FEB|MAR|APR|MAY|JUN|JUL|AUG|SEP|OCT|NOV|DEC)(?:20\d\d|\d\d)?)\b/.exec(l), rest = d ? l.replace(d[0], " ") : "", a = /\b([A-Z]{3})(?: ?[-/] ?| )?([A-Z]{3})\b/.exec(rest);
    if (!d || !a || /DOI|ISSUE|FARE|TAX|TOTAL/.test(l)) continue;
    let on = readDay(d[1]);
    if (on?.length === 5) { const y = +(r.issued ?? "").slice(0, 4); if (!y) continue; on = `${y}-${on}` >= r.issued! ? `${y}-${on}` : `${y + 1}-${on}`; }
    if (on) flights.push({ from: a[1], to: a[2], day: on, used: /\b(USED|FLOWN|FLWN|LFTD|LIFTED)\b/.test(l), airline: /\b([A-Z][A-Z0-9]|[0-9][A-Z]) ?\d{2,4}\b/.exec(rest)?.[1] });
  }
  if (flights.length) {
    const home = flights[0].from; r.out = flights[0].day; r.from = home; r.flown = flights[0].used; r.airline = flights[0].airline;
    // The way back starts after the longest gap between two flights.
    let turn = 0, gap = 0;
    for (let i = 1; i < flights.length; i++) { const g = Date.parse(flights[i].day) - Date.parse(flights[i - 1].day); if (g > gap) { gap = g; turn = i; } }
    if (turn && flights.at(-1)!.to === home) { r.back = flights[turn].day; r.to = flights[turn].from; } else r.to = flights.at(-1)!.to;
  }
  const n = /\b(\d{3}[- ]?\d{10})\b/.exec(s); if (n) r.number = n[1].replace(/ /g, "-");
  const who = /\b([A-Z][A-Z-]{1,30})\/[A-Z]/.exec(s.replace(/[^\n]*(REISSUE|REVALIDATION|CHANGES)[^\n]*/g, "")); if (who) r.surname = who[1][0] + who[1].slice(1).toLowerCase();
  return r;
}

/** Taxes as agents write them: "YQ 300.00 US 44.40", with or without commas and line breaks. Null when something in it isn't a tax. */
export function readTaxes(text: string, currency: string): Tax[] | null {
  const out: Tax[] = [], rest = text.toUpperCase().replace(/\b([A-Z][A-Z0-9]|[0-9][A-Z])[ :]*(\d[\d,]*(?:\.\d+)?)|(\d[\d,]*(?:\.\d+)?) ?([A-Z][A-Z0-9]|[0-9][A-Z])\b/g, (all, a, b, c, d) => {
    const amount = toMinor(b ?? c, currency);
    if (amount === null) return all;
    out.push({ code: a ?? d, amount });
    return " ";
  });
  return /[^\s,;+]/.test(rest) ? null : out;
}
export const taxText = (t: Tax[], currency: string) => t.map((x) => `${x.code} ${plain(x.amount, currency)}`).join(" ");
