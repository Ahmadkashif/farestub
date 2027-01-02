import { pretty, weekdays } from "../engine/days.ts";
import { show } from "../engine/money.ts";
import type { Say, Stay, Topic, Way } from "../engine/read.ts";

/** A condition in plain words. The exact words of the rule stand beside it on every screen and paper. */
const whenOf = { before: "before the first flight", after: "after the first flight", any: "at any time" } as const;
const wayOf: Record<Way, string> = { out: "on the way out", back: "on the return", both: "on both flights", unsaid: "(the text doesn't say which flight)" };
const dayName: Record<string, string> = { SUN: "Sunday", MON: "Monday", TUE: "Tuesday", WED: "Wednesday", THU: "Thursday", FRI: "Friday", SAT: "Saturday" };
export const nameOfDay = (n: number) => dayName[weekdays[n]];
const stay = (s: Stay) => (s.unit === "weekday" ? `the first ${nameOfDay(s.n)} after ${s.from}` : `${s.n} ${s.unit}${s.n === 1 ? "" : "s"} after ${s.from}`);
const periods = (rs: { from: string; to: string }[]) => rs.map((r) => (r.from === r.to ? pretty(r.from) : `${pretty(r.from)} to ${pretty(r.to)}`)).join(", ");
export function saying(c: Say): { name: string; text: string } {
  const money = (f: { amount: number; currency: string }[]) => (f.length ? f.map((m) => show(m.amount, m.currency)).join(" or ") : "free");
  switch (c.kind) {
    case "change": return { name: "Change fee", text: c.allowed ? `${money(c.fees)} ${whenOf[c.when]}${c.per === "direction" ? ", for each direction" : ""}` : `No changes ${whenOf[c.when]}` };
    case "noshow": return { name: "No-show", text: c.allowed ? `${money(c.fees)}${c.when === "any" ? "" : ` ${whenOf[c.when]}`}` : "No changes after a no-show" };
    case "noshow-with": return { name: "No-show and change fee", text: { add: "Both are charged", higher: "The higher of the two", only: "Only the no-show fee" }[c.how] };
    case "highest": return { name: "Two fares", text: "Only the highest fee is charged" };
    case "difference": return { name: "Fare difference", text: "The passenger pays it" };
    case "lower": return { name: "Lower new fare", text: { lost: "The rest is lost", refund: "The rest counts toward the fees", no: "Only an equal or higher fare" }[c.result] };
    case "reprice": return { name: "Which fares to use", text: `${c.fares === "today" ? "Today's fares" : "The fares of the day of issue"}${c.when === "any" ? "" : `, ${whenOf[c.when]}`}` };
    case "min": return { name: "Minimum stay", text: c.stay.map(stay).join(", and ") };
    case "max": return { name: "Maximum stay", text: stay(c.stay) };
    case "season": return { name: "Season", text: `${periods(c.ranges)} ${wayOf[c.way]}` };
    case "blackout": return { name: "Blackout", text: `No travel ${periods(c.ranges)}${c.way === "both" ? "" : ` ${wayOf[c.way]}`}` };
    case "days": return { name: "Days of the week", text: `${c.days.map(nameOfDay).join(", ")} ${wayOf[c.way]}` };
    case "travel": return { name: "Travel dates", text: [c.from && `from ${pretty(c.from)}`, c.until && `until ${pretty(c.until)}`].filter(Boolean).join(" ") };
    case "validity": return { name: "Ticket life", text: `${c.months} months` };
    case "advance": return { name: "Buy ahead", text: `${c.days} days before the flight` };
    case "child": return { name: c.who === "both" ? "Children and infants" : c.who === "child" ? "Children" : "Infants", text: c.free ? "Pay no change fee" : "Pay less, the text doesn't say how much" };
    case "each": return { name: "Every change", text: "The fee is charged each time" };
    case "waiver": return { name: "After a death", text: "The fee is waived with a certificate" };
    case "none": return { name: { min: "Minimum stay", max: "Maximum stay", season: "Season", blackout: "Blackout", days: "Days of the week", travel: "Travel dates" }[c.of], text: "No limit" };
  }
}
export const topicName: Record<Topic, string> = { change: "changes", refund: "refunds", min: "minimum stay", max: "maximum stay", season: "season", blackout: "blackout dates", days: "days of the week", travel: "travel dates", advance: "buying ahead", other: "other rules" };
export const kindName = { adult: ["adult", "adults"], child: ["child", "children"], infant: ["infant", "infants"] } as const;
export const counted = (k: keyof typeof kindName, n: number) => `${n} ${kindName[k][n === 1 ? 0 : 1]}`;
