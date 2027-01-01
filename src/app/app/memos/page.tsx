import type { Metadata } from "next";
import Link from "next/link";
import { daysBetween, pretty } from "@/engine/days";
import { show } from "@/engine/money";
import { type ChangeRow, open, waiting } from "@/product/book";
import { pageWorkspace } from "@/server/page";
import { today } from "@/server/zone";

export const metadata: Metadata = { title: "Debit memos" };
export default async function Page() {
  const ws = await pageWorkspace(), on = today(ws);
  const cs = ws.data.list<ChangeRow>("change", { order: "number", desc: true, limit: 5000 }).map(open).filter((c) => c.after.memo).sort((a, b) => a.after.memo!.on.localeCompare(b.after.memo!.on)), live = cs.filter((c) => !c.after.end), done = cs.filter((c) => c.after.end);
  const sum = new Map<string, number>(); for (const c of live) sum.set(c.ticket.currency, (sum.get(c.ticket.currency) ?? 0) + c.after.memo!.amount);
  return (
    <>
      <h1>Debit memos</h1>
      <p>An airline sends a debit memo when it thinks a change was priced too low. Answer it with the note you saved that day.</p>
      {!cs.length && <p>None so far. When one comes, open the change and choose “A debit memo came”.</p>}
      {live.length > 0 && <section aria-labelledby="l"><h2 id="l">Open: {[...sum].map(([c, n]) => show(n, c)).join(" and ")}</h2><ul className="memos">{live.map((c) => { const m = c.after.memo!, n = daysBetween(m.on, on); return (
        <li key={c.row.id}><p className="big num">{show(m.amount, c.ticket.currency)}</p><div><h3><Link href={`/app/c/${c.row.id}#after`}>{m.number}, {c.row.family}</Link></h3><p>{m.why || "No reason written down."}</p></div><p>{waiting(c)}<br /><span className="quiet">{n === 0 ? "Dated today" : `${n} ${n === 1 ? "day" : "days"} old`}</span></p></li>); })}</ul></section>}
      {done.length > 0 && <section aria-labelledby="d"><h2 id="d">Closed</h2><div className="scroll"><table><thead><tr><th scope="col">Memo</th><th scope="col">Asked</th><th scope="col">Paid</th><th scope="col">Closed</th><th scope="col">Reason given</th></tr></thead><tbody>{done.map((c) => <tr key={c.row.id}><th scope="row"><Link href={`/app/c/${c.row.id}#after`}>{c.after.memo!.number}, {c.row.family}</Link></th><td>{show(c.after.memo!.amount, c.ticket.currency)}</td><td>{c.after.end!.how === "won" ? "Nothing, taken back" : show(c.after.end!.amount, c.ticket.currency)}</td><td>{pretty(c.after.end!.on)}</td><td>{c.after.memo!.why}</td></tr>)}</tbody></table></div></section>}
    </>
  );
}
