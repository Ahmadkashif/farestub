import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Do } from "@/client/account-forms";
import { Chosen, Closing, Letter, MemoForm, Message, QuoteForm, Reissued, SaveNote } from "@/client/after";
import { AddDate, DateTools, Question } from "@/client/dates";
import { Act } from "@/client/parts";
import { PasteRule, RuleCard } from "@/client/rule";
import { AboutForm, TicketForm } from "@/client/ticket-form";
import { addDays, pretty, weekday } from "@/engine/days";
import { plain, show } from "@/engine/money";
import type { Ask } from "@/engine/price";
import { taxText } from "@/engine/ticket";
import { asOf, type ChangeRow, type NoteRow, open, type Priced, priceOf, ready, stale, waiting } from "@/product/book";
import { askOwner, canDelete } from "@/product/finished";
import { dates as span, isClosed } from "@/product/moves";
import { letter, type NoteBody } from "@/product/notes";
import { counted, nameOfDay } from "@/product/say";
import { pageWorkspace } from "@/server/page";
import { getShare } from "@/server/share";
import { dayOf, today } from "@/server/zone";

export async function generateMetadata({ params }: PageProps<"/app/c/[id]">): Promise<Metadata> {
  const ws = await pageWorkspace(), row = ws.data.find<ChangeRow>("change", (await params).id);
  return { title: row ? `${row.family}, ${row.route}` : "Change" };
}
export default async function Page({ params }: PageProps<"/app/c/[id]">) {
  const ws = await pageWorkspace(), row = ws.data.find<ChangeRow>("change", (await params).id);
  if (!row) notFound();
  const c = open(row), t = c.ticket, on = today(ws), path = `/api/changes/${row.id}`, me = ws.userName, shut = isClosed(row.status), live = !shut;
  const priced = c.options.map((o) => priceOf(c, o, asOf(c))), good = priced.filter(ready), old = stale(c), notes = ws.data.list<NoteRow>("note", { where: { change_id: row.id }, order: "version", desc: true });
  const asks = new Map<string, { ask: Ask; for: string[] }>(); for (const p of priced) for (const a of p.asks) if (a.choices.length || a.number) { const x = asks.get(a.key) ?? { ask: a, for: [] }; x.for.push(pretty(p.option.back ?? p.option.out)); asks.set(a.key, x); }
  const covers = { both: t.back ? "Both flights" : "The flight", out: "The way out", back: "The return" }, note = notes[0] && (JSON.parse(notes[0].body) as NoteBody), chosen = c.options.find((o) => o.id === row.chosen);
  const dated = <R extends { at: string }>(r: R): R => ({ ...r, at: r.at && dayOf(ws, r.at) }), answered = Object.entries(c.answers);
  return (
    <>
      <div className="change-head">
        <div><h1>{row.family}</h1><p className="lead">{row.route}</p></div>
        <p className="now"><b>{waiting(c)}</b><span className="quiet">Change {row.number}</span></p>
      </div>
      <section aria-labelledby="ticket" className="ticket"><h2 id="ticket" className="vh">The ticket</h2>
        <dl><div><dt>Way out</dt><dd>{pretty(t.out)}{t.flown && <small> flown</small>}</dd></div><div><dt>Return</dt><dd>{t.back ? pretty(t.back) : "One way"}</dd></div><div><dt>Issued</dt><dd>{pretty(t.issued)}</dd></div>
          {t.groups.map((g, i) => <div key={i} className="paid"><dt>{counted(g.kind, g.count)}, each</dt><dd>{show(g.fare, t.currency)}<small> and {taxText(g.taxes, t.currency) || "no taxes"}</small></dd></div>)}{t.noShow && <div><dt>No-show</dt><dd>Yes</dd></div>}</dl>
        <details className="more"><summary>{shut ? "Details" : "Correct the ticket or the details"}</summary><div className="stack">{live && <TicketForm id={row.id} ticket={t} />}<AboutForm id={row.id} about={{ family: row.family, phone: row.phone, lang: row.lang, route: row.route, ticket_number: row.ticket_number, agency_fee: plain(row.agency_fee, t.currency) }} currency={t.currency} memo={row.memo} />
          {canDelete(ws, row) ? <div className="danger"><Do path={path} method="DELETE" confirm={`Delete change ${row.number} for ${row.family}, with ${notes.length ? `its ${notes.length} saved ${notes.length === 1 ? "note" : "notes"}` : "its fare rules and prices"}?`} then="/app">Delete this change</Do></div> : <p className="quiet">The new ticket was issued. {askOwner(ws, "delete this change")}</p>}</div></details>
      </section>

      {asks.size > 0 && live && <section aria-labelledby="asks" className="asks"><h2 id="asks">The rule doesn&apos;t say. You decide.</h2><p>Ask the consolidator if you are not sure. Your name goes on the note with the answer.</p><ul>{[...asks.values()].map((a) => <Question key={a.ask.key} path={path} ask={a.ask} cur={t.currency} />)}</ul></section>}

      <section aria-labelledby="rule"><h2 id="rule">Fare rule</h2>
        {!c.rules.length && <p>Paste the rule of the fare on this ticket. Farestub shows what it read beside the exact words, and you confirm it.</p>}
        {c.rules.map((r) => <div key={r.id}><RuleCard path={path} rule={dated(r)} locked={shut} covers={covers[r.way]} me={me} drop /></div>)}
        {live && (c.rules.length ? c.rules.length < 4 && <details className="more"><summary>Another fare on the same ticket? Paste its rule too</summary><PasteRule path={path} move={{ do: "rule-add" }} oneWay={!t.back} /></details> : <PasteRule path={path} move={{ do: "rule-add" }} oneWay={!t.back} />)}
      </section>

      <section aria-labelledby="dates"><h2 id="dates">New dates</h2>
        {priced.length > 0 && <ul className="coupons">{priced.map((p) => <Coupon key={p.option.id} p={p} cur={t.currency} was={t} chosen={row.chosen === p.option.id} path={live ? path : ""}>
          {live && <DateTools path={path} ticket={t} date={p.option} me={me} open={p.asks.some((a) => a.key === "own-rules")}>{ready(p) && <SaveNote id={row.id} option={p.option.id}>Save a note of this price</SaveNote>}</DateTools>}
          {p.option.rule && <RuleCard path={path} rule={dated(p.option.rule)} locked={shut} covers="The new fare" me={me} />}</Coupon>)}</ul>}
        {live && <AddDate key={c.options.length} path={path} ticket={t} first={!c.options.length} />}
        {answered.length > 0 && <details className="more"><summary>Your answers</summary><ul className="plainlist">{answered.map(([k, a]) => <li key={k}><span>{k.startsWith("rate-") ? `Exchange rate for ${k.slice(5)}: ${a.value}` : k.startsWith("tax-") ? `Tax ${k.slice(4)}: given back` : k.endsWith("-fee") ? `${k.startsWith("child") ? "Child" : "Infant"} pays ${a.value}% of the fee` : `${label(k)}: ${say[a.value] ?? a.value}`} <small>{a.by}, {pretty(a.at.slice(0, 10))}</small></span>{live && <Act path={path} body={{ do: "answer", key: k, value: "" }}>Ask again</Act>}</li>)}</ul></details>}
      </section>

      {(c.quote || (live && good.length > 0) || row.chosen === "call") && <section aria-labelledby="quote"><h2 id="quote">Tell the family</h2>
        {row.chosen === "call" && <p className="flag need">They looked at the dates and asked for a call.{row.phone && ` ${row.phone}`}</p>}
        {old && live && <p className="flag">Something changed after you made this quote. The family now sees that the prices have ended. Make a new one.</p>}
        {c.quote && !old && live && c.quote.until < on && <p className="flag">These prices ended on {pretty(c.quote.until)}. Check them and make a new quote.</p>}
        {c.quote && !old && <Message key={c.quote.at} id={row.id} quote={{ ...c.quote, lang: row.lang }} agency={ws.name} link={getShare(ws, "change", row.id)} />}
        <div className="tell">{live && good.length > 0 && (c.quote && !old ? <details className="more"><summary>Make a new quote</summary><QuoteForm path={path} again dates={good.map(offer(t.currency))} until={addDays(on, 3)} today={on} /></details> : <QuoteForm path={path} again={!!c.quote} dates={good.map(offer(t.currency))} until={addDays(on, 3)} today={on} />)}
        {live && good.length > 0 && row.status !== "chosen" && <details className="more" open><summary>Did they tell you by phone?</summary><Chosen path={path} dates={good.map(offer(t.currency))} /></details>}</div>
      </section>}

      {(row.status === "chosen" || c.after.reissued) && chosen && <section aria-labelledby="after" className="after"><h2 id="after">{shut ? "After the change" : `They want ${span(chosen)}`}</h2>
        {row.status === "chosen" && <><p>Issue the new ticket in your reservation system. Then mark it here. Farestub saves the note at the same moment and locks this page.</p><Reissued path={path} today={on} from={t.issued} /></>}
        {c.after.reissued && <ul className="plainlist num"><li><span>New ticket issued on {pretty(c.after.reissued.on)}{c.after.reissued.ticket && `, number ${c.after.reissued.ticket}`}</span></li>{c.after.memo && <li><span>Debit memo {c.after.memo.number} of {pretty(c.after.memo.on)}, {show(c.after.memo.amount, t.currency)}{c.after.memo.why && `. The airline says: ${c.after.memo.why}`}</span></li>}{c.after.dispute && <li><span>Answered on {pretty(c.after.dispute.on)} by {c.after.dispute.by}</span></li>}{c.after.end && <li><span>{c.after.end.how === "won" ? "Taken back by the airline" : `Paid ${show(c.after.end.amount, t.currency)}`} on {pretty(c.after.end.on)}</span></li>}</ul>}
        {row.status === "reissued" && <MemoForm path={path} today={on} from={c.after.reissued!.on} currency={t.currency} />}
        {row.status === "memo" && note && <Letter text={letter(note, c.after.memo!, notes[0].version)} />}
        {(row.status === "memo" || row.status === "disputed") && <Closing path={path} today={on} from={c.after.dispute?.on ?? c.after.memo!.on} disputed={row.status === "disputed"} currency={t.currency} amount={plain(c.after.memo!.amount, t.currency)} />}
      </section>}

      {notes.length > 0 && <section aria-labelledby="notes"><h2 id="notes">Saved notes</h2><ul className="plainlist">{notes.map((n) => { const b = JSON.parse(n.body) as NoteBody; return <li key={n.id}><a href={`/api/notes/${n.id}`} target="_blank" rel="noreferrer">Version {n.version}, {b.now}</a><span className="quiet">Saved by {b.madeBy} on {pretty(b.madeOn)}</span></li>; })}</ul></section>}

      <div className="row last">{live && <Act path={path} body={{ do: "dropped" }}>They keep the old dates</Act>}{(shut || row.status === "chosen") && <Act path={path} body={{ do: "reopen" }}>Go one step back</Act>}</div>
    </>
  );
}
const say: Record<string, string> = { yes: "yes", no: "no", highest: "only the highest", sum: "both", add: "both are charged", higher: "the higher of the two", only: "only the no-show fee", none: "no extra fee", lost: "it is lost", refund: "it counts toward the fees" };
const label = (k: string) => (k.startsWith("which-") ? "Which change fee" : k.startsWith("advance-") ? "Buying ahead counts" : ({ combine: "Fees of two fares", validity: "Ticket still good", noshow: "After a no-show", "noshow-with": "No-show and change fee", lower: "Lower new fare" }[k] ?? "Is the date allowed where the text is unclear"));
const offer = (cur: string) => (p: Priced) => ({ id: p.option.id, name: span(p.option), price: p.back ? `${show(p.back, cur)} left over` : show(p.total, cur) });

function Coupon({ p, cur, was, chosen, path, children }: { path: string; p: Priced; cur: string; was: { out: string; back: string | null }; chosen: boolean; children: React.ReactNode }) {
  const o = p.option, lead = o.back && o.back !== was.back ? o.back : o.out, [, m, d] = lead.split("-"), tone = p.state === "stop" ? "stop" : ready(p) ? "go" : "ask";
  const word = p.state === "stop" ? "Not allowed" : p.state === "ask" ? "Not priced yet" : p.back ? `${show(p.back, cur)} left over` : show(p.total, cur);
  return (
    <li className={`coupon ${tone}`}>
      <div className="stub"><span>{nameOfDay(weekday(lead))}</span><b className="num">{+d}</b><span>{pretty(`2028-${m}-01`).split(" ")[1]} {lead.slice(0, 4)}</span></div>
      <div className="body">
        <h3>{word}</h3><p className="quiet">{span(o)}{o.fare === "other" && (o.checkedBy ? `. Another fare, checked by ${o.checkedBy}` : ". Another fare")}{chosen && <b>. The family chose this.</b>}</p>
        {p.state === "ok" && !p.firm && <p className="flag need">Not final. Confirm the fare rule first.</p>}
        {p.stops.map((s, i) => <div key={i} className="reason"><p>{s.why}</p>{s.quote && <blockquote><mark>{s.quote}</mark></blockquote>}</div>)}
        {p.asks.filter((a) => a.key !== "own-rules").map((a) => <p key={a.key} className="reason">{a.choices.length || a.number ? `Waiting for your answer: ${a.why}` : a.why}</p>)}
        {p.groups.length > 0 && <details className="sum"><summary>How we got there</summary>{p.groups.map((g, i) => <table key={i}><caption>{counted(g.kind, g.count)}</caption><tbody>{g.steps.map((s, k) => <tr key={k}><th scope="row">{s.label}<small>{s.how}</small>{path && s.what === "tax" && s.amount === 0 && <Act path={path} body={{ do: "answer", key: `tax-${s.label.slice(4)}`, value: "back" }}>The airline gives this back</Act>}</th><td>{show(s.amount, cur)}</td></tr>)}<tr className="total"><th scope="row">Each{g.count > 1 && <small>times {g.count} is {show(g.each * g.count, cur)}</small>}</th><td>{show(g.each, cur)}</td></tr></tbody></table>)}{p.notes.map((n) => <p key={n}>{n}</p>)}</details>}
        {children}
      </div>
    </li>
  );
}
