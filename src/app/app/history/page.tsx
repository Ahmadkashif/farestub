import type { Metadata } from "next";
import { history } from "@/server/audit";
import { pageWorkspace } from "@/server/page";
import { zoneOf } from "@/server/zone";

export const metadata: Metadata = { title: "History" };

const said: Record<string, string> = {
  "workspace.zone": "changed the time zone", "change.added": "started a change", "change.changed": "corrected the details", "change.ticket": "corrected the ticket", "change.deleted": "deleted a change", "change.dropped": "put a change away", "change.reopened": "went one step back",
  "change.rule.added": "pasted a fare rule", "change.rule.removed": "took a fare rule out", "change.rule.changed": "changed what a rule covers", "change.rule.signed": "confirmed a fare rule", "change.condition.added": "added a condition", "change.condition.changed": "corrected a condition", "change.condition.removed": "took a condition out", "change.sentence.settled": "settled a sentence", "change.sentence.opened": "opened a sentence again",
  "change.date.added": "added a date", "change.date.changed": "changed a date", "change.date.removed": "took a date out", "change.date.checked": "signed that they checked the new fare's rule", "change.answered": "answered a question", "change.answer.cleared": "took an answer back",
  "change.quoted": "made a quote", "change.chosen": "marked the family's choice", "change.reissued": "marked the new ticket as issued", "change.memo": "wrote down a debit memo", "change.disputed": "answered a debit memo", "change.won": "wrote that a debit memo was taken back", "change.paid": "wrote that a debit memo was paid",
  "family.chose": "picked a date", "family.call": "asked for a call", "note.saved": "saved a note", "link.made": "made a link", "link.renewed": "replaced a link", "link.stopped": "switched off a link", "file.added": "added a file", "file.deleted": "deleted a file",
};
const names: Record<string, string> = { family: "family name", phone: "phone", lang: "language", route: "route", ticket_number: "ticket number", agency_fee: "service fee in the smallest unit", memo: "office note" };
/** What a correction changed, in a few words. The full record is in the export. */
function changed(before: string | null, after: string | null) {
  if (!before || !after) return "";
  try {
    const a = JSON.parse(before), b = JSON.parse(after), short = (v: unknown) => (v === null || v === "" ? "empty" : String(v).slice(0, 40));
    const list = Object.keys(b).filter((k) => names[k] && k in a && a[k] !== b[k]).map((k) => `${names[k]} from ${short(a[k])} to ${short(b[k])}`);
    return list.length ? `: ${list.join(", ")}` : "";
  } catch { return ""; }
}
export default async function Page() {
  const ws = await pageWorkspace(), when = new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeStyle: "short", timeZone: zoneOf(ws).zone });
  return (
    <>
      <h1>History</h1>
      <p>The last 200 steps in this agency. The full record is in the export.</p>
      <ul className="plainlist num">{history(ws.id, { count: 200 }).map((h) => (
        <li key={h.id}><span><time dateTime={h.at}>{when.format(new Date(h.at))}</time> {h.user_name}: {said[h.action] ?? h.action.replace(".", " ")}{h.subject && h.subject !== "change" && `, ${h.subject}`}{changed(h.before, h.after)}</span></li>
      ))}</ul>
    </>
  );
}
