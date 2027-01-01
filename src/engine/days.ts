/** A calendar day as "2026-08-26". No clocks and no time zones. */
export type Day = string;
export type Range = { from: string; to: string }; // "2026-12-15" with a year, "12-15" for every year
const DAY = 86_400_000;
const at = (d: Day) => Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10));
const day = (ms: number): Day => new Date(ms).toISOString().slice(0, 10);
export const isDay = (d: string) => /^\d{4}-\d{2}-\d{2}$/.test(d) && day(at(d)) === d;
export const addDays = (d: Day, n: number) => day(at(d) + n * DAY);
export const daysBetween = (a: Day, b: Day) => Math.round((at(b) - at(a)) / DAY);
/** How old something is. After a move to a zone further west a saved day can be tomorrow, and it then counts as today. */
export const daysOld = (d: Day, today: Day) => Math.max(0, daysBetween(d, today));
export const weekday = (d: Day) => new Date(at(d)).getUTCDay();
/** 31 January plus one month is the last day of February. */
export function addMonths(d: Day, n: number): Day {
  const y = +d.slice(0, 4), m = +d.slice(5, 7) - 1 + n, last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  return day(Date.UTC(y, m, Math.min(+d.slice(8, 10), last)));
}
export const months = "JAN FEB MAR APR MAY JUN JUL AUG SEP OCT NOV DEC".split(" ");
export const weekdays = "SUN MON TUE WED THU FRI SAT".split(" ");
/** True when the day is inside. A range without years may run over New Year. */
export function inRange(d: Day, r: Range) {
  if (r.from.length === 10 || r.to.length === 10) return d >= (r.from.length === 10 ? r.from : `0000-${r.from}`) && d <= r.to;
  const x = d.slice(5);
  return r.from <= r.to ? x >= r.from && x <= r.to : x >= r.from || x <= r.to;
}
/** "26AUG", "26 AUG 26", "26AUG2026", "AUG 26, 2026". */
export const dayText = String.raw`(?:\d{1,2} ?(?:${months.join("|")})[A-Z]{0,6} ?(?:20\d\d|\d\d(?![\d ]*(?:${months.join("|")})))?|(?:${months.join("|")})[A-Z]{0,6} \d{1,2}(?:,? 20\d\d)?)`;
export function readDay(t: string): string | null {
  const s = t.trim().toUpperCase(), a = /^(\d{1,2}) ?([A-Z]{3})[A-Z]* ?(\d{2}|\d{4})?$/.exec(s), b = /^([A-Z]{3})[A-Z]* (\d{1,2})(?:,? (\d{4}))?$/.exec(s);
  const [d, m, y] = a ? [a[1], a[2], a[3]] : b ? [b[2], b[1], b[3]] : [];
  const month = m ? months.indexOf(m) + 1 : 0;
  if (!d || !month || +d < 1 || +d > 31) return null;
  const md = `${String(month).padStart(2, "0")}-${d.padStart(2, "0")}`;
  return y ? `${y.length === 2 ? "20" + y : y}-${md}` : md;
}
export const pretty = (d: string) => { const p = d.split("-"), [m, x] = p.slice(-2); return `${+x} ${months[+m - 1][0]}${months[+m - 1].slice(1).toLowerCase()}${p.length === 3 ? " " + p[0] : ""}`; };
