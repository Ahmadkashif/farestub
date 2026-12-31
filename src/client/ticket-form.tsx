"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { addDays } from "@/engine/days";
import { currencies, plain, toMinor } from "@/engine/money";
import type { Group, Kind, Ticket } from "@/engine/price";
import { langs } from "@/engine/quote";
import { readTaxes, readTicket, taxText } from "@/engine/ticket";
import { Field, Form } from "./form";
import { Area, type Choice, Pick } from "./parts";
import { send } from "./send";

type V = Record<string, string>;
export const kinds: Choice[] = [{ id: "adult", name: "Adult" }, { id: "child", name: "Child" }, { id: "infant", name: "Infant" }];
export const languages: Choice[] = Object.entries(langs).map(([id, name]) => ({ id, name }));
export function amount(text: string, currency: string, what: string) {
  const n = toMinor(text.trim(), currency);
  if (n === null) throw new Error(`${what}: write an amount such as ${plain(12345, currency)}.`);
  return n;
}
export function taxes(text: string, currency: string, what = "Taxes") {
  const t = readTaxes(text, currency);
  if (!t) throw new Error(`${what}: write each code with its amount, such as YQ ${plain(30000, currency)} US ${plain(4440, currency)}.`);
  return t;
}
type Start = { ticket: Partial<Omit<Ticket, "groups">>; groups: Partial<Group>[] };
function toTicket(v: V, n: number): Ticket {
  const currency = v.currency, flown = v.used !== "no";
  return {
    currency, issued: v.issued, out: v.out, back: v.back || null, flown, noShow: v.noShow === "yes",
    groups: Array.from({ length: n }, (_, i) => ({
      kind: v[`kind${i}`] as Kind, count: Number(v[`count${i}`]), fare: amount(v[`fare${i}`], currency, "Fare"), taxes: taxes(v[`tax${i}`] ?? "", currency),
      ...(flown ? { flownFare: amount(v[`ffare${i}`], currency, "What the flown part was worth"), flownTaxes: taxes(v[`ftax${i}`] ?? "", currency, "Taxes of the flown part") } : {}),
    })),
  };
}
function TicketFields({ start, count, setCount }: { start: Start; count: number; setCount: (n: number) => void }) {
  const t = start.ticket, [cur, setCur] = useState(t.currency ?? "USD"), [used, setUsed] = useState(!!t.flown), money = (n?: number) => (n === undefined ? "" : plain(n, cur));
  return (
    <>
      <div className="grid4">
        <Field label="Issued on" name="issued" type="date" defaultValue={t.issued} />
        <Field label="Way out" name="out" type="date" defaultValue={t.out} />
        <Field label="Return" name="back" type="date" defaultValue={t.back ?? ""} required={false} hint="Leave empty for one way." />
        <Pick label="Currency of the ticket" name="currency" options={currencies.map((c) => ({ id: c, name: c }))} value={cur} onPick={setCur} />
      </div>
      <div className="grid2">
        <Pick label="Has any of it been flown?" name="used" options={[{ id: "no", name: "No" }, { id: "yes", name: "Yes, the way out" }]} value={used ? "yes" : "no"} onPick={(x) => setUsed(x === "yes")} />
        <Pick label="Did they miss the flight without telling the airline?" name="noShow" options={[{ id: "no", name: "No" }, { id: "yes", name: "Yes, it is a no-show" }]} value={t.noShow ? "yes" : "no"} />
      </div>
      {Array.from({ length: count }, (_, i) => { const g = start.groups[i] ?? {}; return (
        <fieldset key={i} className="paxes"><legend>{count > 1 ? `Passengers, line ${i + 1}` : "Passengers"}</legend>
          <div className="grid4">
            <Pick label="Who" name={`kind${i}`} options={kinds} value={g.kind ?? (i ? "child" : "adult")} />
            <Field label="How many" name={`count${i}`} type="number" min={1} max={60} defaultValue={g.count ?? 1} />
            <Field label="Base fare, each" name={`fare${i}`} inputMode="decimal" defaultValue={money(g.fare)} hint="Without taxes." />
            <Field label="Taxes, each" name={`tax${i}`} required={false} defaultValue={g.taxes ? taxText(g.taxes, cur) : ""} placeholder="YQ 300.00 US 44.40" hint="Code, then amount." />
          </div>
          {used && <div className="grid2"><Field label="What the flown part was worth, each" name={`ffare${i}`} inputMode="decimal" defaultValue={money(g.flownFare)} hint="From the fare calculation line." /><Field label="Taxes of the flown part, each" name={`ftax${i}`} required={false} defaultValue={g.flownTaxes ? taxText(g.flownTaxes, cur) : ""} /></div>}
        </fieldset>); })}
      <div className="row">{count < 8 && <button type="button" onClick={() => setCount(count + 1)}>Add children or other passengers</button>}{count > 1 && <button type="button" onClick={() => setCount(count - 1)}>Take the last line out</button>}</div>
    </>
  );
}
export type About = { family: string; phone: string; lang: string; route: string; ticket_number: string; agency_fee: string };
function AboutFields({ a }: { a: Partial<About> }) {
  return (
    <div className="grid3">
      <Field label="Family name" name="family" maxLength={80} defaultValue={a.family} autoComplete="off" />
      <Field label="Route" name="route" maxLength={80} defaultValue={a.route} placeholder="New York to Lagos" autoComplete="off" />
      <Field label="Ticket number" name="ticket_number" maxLength={40} defaultValue={a.ticket_number} required={false} autoComplete="off" />
      <Field label="Phone" name="phone" type="tel" maxLength={40} defaultValue={a.phone} required={false} autoComplete="off" />
      <Pick label="Language for the family" name="lang" options={languages} value={a.lang ?? "en"} />
      <Field label="Your service fee, each" name="agency_fee" inputMode="decimal" defaultValue={a.agency_fee ?? "0"} hint="In the ticket's currency." />
    </div>
  );
}
const aboutOf = (v: V, currency: string) => ({ family: v.family, phone: v.phone, lang: v.lang, route: v.route, ticket_number: v.ticket_number, agency_fee: amount(v.agency_fee || "0", currency, "Your service fee") });

const example = (today: string) => { const d = (n: number) => { const [y, m, x] = addDays(today, n).split("-"); return `${x}${"JAN FEB MAR APR MAY JUN JUL AUG SEP OCT NOV DEC".split(" ")[+m - 1]}${y.slice(2)}`; }; return `TKT-999-5550100123   DOI-${d(-40)}\nSAMPLE/ADA MRS\n1 ZZ 101 ${d(21)} JFKLOS OPEN\n2 ZZ 102 ${d(28)} LOSJFK OPEN\nFARE USD 700.00\nTAX 300.00YQ 44.40US 50.00NG\nTOTAL USD 1094.40`; };
/** A new change: paste the ticket and check what was read, or type it. */
export function NewChange({ today, fee }: { today: string; fee: string }) {
  const [start, setStart] = useState<{ n: number; s: Start; about: Partial<About>; say: string }>({ n: 0, s: { ticket: {}, groups: [{}] }, about: { agency_fee: fee }, say: "" }), [count, setCount] = useState(1), [text, setText] = useState("");
  const read = (raw: string) => {
    const r = readTicket(raw), got = [r.fare !== undefined && "fare", r.taxes.length && `${r.taxes.length} ${r.taxes.length === 1 ? "tax" : "taxes"}`, r.issued && "issue date", r.out && "way out", r.back && "return", r.number && "ticket number"].filter(Boolean);
    const missing = [r.fare === undefined && "the fare", !r.issued && "the issue date", !r.out && "the dates"].filter(Boolean);
    setCount(1);
    setStart((o) => ({ n: o.n + 1, s: { ticket: { currency: r.currency, issued: r.issued, out: r.out, back: r.back, flown: r.flown }, groups: [{ kind: "adult", count: 1, fare: r.fare, taxes: r.taxes }] }, about: { agency_fee: fee, family: r.surname, route: r.from && r.to ? `${r.from} to ${r.to}` : undefined, ticket_number: r.number }, say: got.length ? `We read: ${got.join(", ")}.${missing.length ? ` We could not find ${missing.join(" or ")}. Fill it in below.` : " Check it below."}` : "We found no fare, tax or date in that text. Fill in the form below." }));
  };
  return (
    <>
      <section className="paste" aria-labelledby="p"><h2 id="p">Paste the ticket</h2>
        <p>Copy the ticket image or the receipt from your reservation system. One passenger is enough. Nothing is saved yet.</p>
        <p data-part="field"><label htmlFor="raw">Ticket text</label><textarea id="raw" className="gds" rows={7} maxLength={20000} spellCheck={false} value={text} onChange={(e) => setText(e.target.value)} /></p>
        <div className="row"><button type="button" disabled={!text.trim()} onClick={() => read(text)}>Read the ticket</button><button type="button" className="plain" onClick={() => { const e = example(today); setText(e); read(e); }}>Use a made-up ticket</button></div>
        <p role="status">{start.say}</p></section>
      <section aria-labelledby="t"><h2 id="t">Check or type it</h2>
        <Form key={start.n} button="Save the ticket" className="wide" action={async (v) => { const t = toTicket(v, count), { change } = await send<{ change: { id: string } }>("/api/changes", { ...aboutOf(v, t.currency), ticket: t }); window.location.assign(`/app/c/${change.id}`); }}>
          <AboutFields a={start.about} /><TicketFields start={start.s} count={count} setCount={setCount} />
        </Form></section>
    </>
  );
}
export function TicketForm({ id, ticket }: { id: string; ticket: Ticket }) {
  const router = useRouter(), [count, setCount] = useState(ticket.groups.length);
  return <Form button="Save the ticket" className="wide" action={async (v) => { await send(`/api/changes/${id}`, { do: "ticket", ticket: toTicket(v, count) }, "PATCH"); router.refresh(); return "Saved."; }}><TicketFields start={{ ticket, groups: ticket.groups }} count={count} setCount={setCount} /></Form>;
}
export function AboutForm({ id, about, currency, memo }: { id: string; about: About; currency: string; memo: string }) {
  const router = useRouter();
  return <Form button="Save" className="wide" action={async (v) => { await send(`/api/changes/${id}`, { do: "about", change: { ...aboutOf(v, currency), memo: v.memo } }, "PATCH"); router.refresh(); return "Saved."; }}><AboutFields a={about} /><Area label="Note for the office" name="memo" max={2000} rows={2} defaultValue={memo} hint="The family doesn't see it." /></Form>;
}
