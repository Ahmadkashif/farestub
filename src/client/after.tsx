"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { addDays } from "@/engine/days";
import { langs, htmlLang, type Lang, message, type Quote } from "@/engine/quote";
import { toMinor } from "@/engine/money";
import { Field, Form } from "./form";
import { Act, Area, Copy, Pick } from "./parts";
import { send } from "./send";
import { languages } from "./ticket-form";

export function QuoteForm({ path, dates, until, today, again }: { path: string; dates: { id: string; name: string; price: string }[]; until: string; today: string; again: boolean }) {
  const router = useRouter();
  return (
    <Form button={again ? "Make a new quote" : "Make the quote"} action={async (_v, f) => { const d = new FormData(f); await send(path, { do: "quote", until: d.get("until"), ids: d.getAll("ids") }, "PATCH"); router.refresh(); }}>
      <fieldset><legend>Dates to offer</legend>{dates.map((d) => <label key={d.id} className="check"><input type="checkbox" name="ids" value={d.id} defaultChecked />{d.name}, {d.price}</label>)}</fieldset>
      <Field label="Prices hold until" name="until" type="date" min={today} defaultValue={until} hint="Your reservation system can change its fares at any time. Keep it short." />
    </Form>
  );
}
type Link = { url: string; expiresAt: string; openedAt: string | null } | null;
/** The message for WhatsApp or e-mail, and the page where the family picks a date. */
export function Message({ id, quote, agency, link: first }: { id: string; quote: Quote; agency: string; link: Link }) {
  const [link, setLink] = useState(first), [lang, setLang] = useState<Lang>(quote.lang), [say, setSay] = useState(""), text = message(quote, agency, link?.url ?? null, lang);
  const act = async (what: "make" | "renew" | "stop") => { setSay(""); try { setLink((await send<{ link: Link }>("/api/shares", { kind: "change", id, do: what })).link); } catch (e) { setSay((e as Error).message); } };
  return (
    <div className="message">
      <div className="stack"><Pick label="Language of the message" name="lang" options={languages} value={lang} onPick={(v) => setLang(v as Lang)} />
        <div className="stack">{link ? <><p>The message ends with a link to a page where they pick a date themselves. It works until {link.expiresAt.slice(0, 10)}. {link.openedAt ? "They opened it." : "Nobody has opened it yet."}</p><p><a href={link.url} target="_blank" rel="noreferrer">See what they see</a></p><div className="row"><button type="button" className="plain" onClick={() => act("renew")}>Replace the link</button><button type="button" className="plain" onClick={() => act("stop")}>Switch it off</button></div></>
          : <><p>Add a link, and they can pick a date on their phone.</p><p><button type="button" onClick={() => act("make")}>Add a link to the message</button></p></>}<p role="alert">{say}</p></div></div>
      <div className="stack"><p data-part="field"><label htmlFor="msg">Message to paste, in {langs[lang]}</label><textarea id="msg" readOnly rows={16} lang={htmlLang[lang]} value={text} /></p><Copy text={text}>Copy the message</Copy></div>
    </div>
  );
}
export function SaveNote({ id, option, children }: { id: string; option: string; children: string }) {
  const router = useRouter(), [say, setSay] = useState(""), [url, setUrl] = useState("");
  return <span className="act"><button type="button" onClick={async () => { setSay(""); try { setUrl((await send<{ url: string }>(`/api/changes/${id}/notes`, { option })).url); router.refresh(); } catch (e) { setSay((e as Error).message); } }}>{children}</button>{url && <a href={url} target="_blank" rel="noreferrer">Open the note</a>}<span role="alert">{say}</span></span>;
}
/** The earliest day to choose. After a move to a zone further west the step before can be tomorrow, and today is then taken. */
const first = (from: string, today: string) => (from === addDays(today, 1) ? today : from);
export function Reissued({ path, today, from }: { path: string; today: string; from: string }) {
  const router = useRouter();
  return <Form button="The new ticket is out" action={async (v) => { await send(path, { do: "reissued", on: v.on, ticket: v.ticket }, "PATCH"); router.refresh(); }}><div className="grid2"><Field label="Issued on" name="on" type="date" defaultValue={today} min={first(from, today)} max={today} /><Field label="New ticket number" name="ticket" required={false} maxLength={40} autoComplete="off" /></div></Form>;
}
export function MemoForm({ path, today, from, currency }: { path: string; today: string; from: string; currency: string }) {
  const router = useRouter(), [on, setOn] = useState(false);
  if (!on) return <p><button type="button" onClick={() => setOn(true)}>A debit memo came</button></p>;
  return (
    <Form button="Save the debit memo" action={async (v) => { const n = toMinor(v.amount.trim(), currency); if (n === null) throw new Error("Write the amount of the memo as a number."); await send(path, { do: "memo", on: v.on, number: v.number, amount: n, why: v.why }, "PATCH"); router.refresh(); }}>
      <div className="grid2"><Field label="Memo number" name="number" maxLength={60} autoComplete="off" /><Field label={`Amount in ${currency}`} name="amount" inputMode="decimal" /><Field label="Date of the memo" name="on" type="date" defaultValue={today} min={first(from, today)} max={today} /></div>
      <Area label="The airline's reason, in its words" name="why" rows={2} max={1000} />
    </Form>
  );
}
export function Letter({ text }: { text: string }) {
  const [t, setT] = useState(text);
  return <div className="stack"><p data-part="field"><label htmlFor="letter">Your answer to the airline</label><textarea id="letter" rows={18} value={t} onChange={(e) => setT(e.target.value)} aria-describedby="letter-h" /><small id="letter-h">Written from the saved note. Read it, change what you like, and send it with the note through the airline&apos;s own channel. We send nothing.</small></p><Copy text={t}>Copy the answer</Copy></div>;
}
export function Closing({ path, today, from, disputed, currency, amount }: { path: string; today: string; from: string; disputed: boolean; currency: string; amount: string }) {
  const router = useRouter(), [how, setHow] = useState(disputed ? "won" : "disputed");
  return (
    <Form key={String(disputed)} button="Save" action={async (v) => { const n = how === "paid" ? toMinor(v.amount.trim(), currency) : 0; if (n === null) throw new Error("Write the amount you paid as a number."); await send(path, { do: how, on: v.on, ...(how === "paid" ? { amount: n } : {}) }, "PATCH"); router.refresh(); }}>
      <div className="grid3"><Pick label="What happened?" name="how" options={[...(disputed ? [] : [{ id: "disputed", name: "We sent our answer" }]), { id: "won", name: "The airline took it back" }, { id: "paid", name: "We paid it" }]} value={how} onPick={setHow} />
        <Field label="On" name="on" type="date" defaultValue={today} min={first(from, today)} max={today} />{how === "paid" && <Field label={`Paid, in ${currency}`} name="amount" inputMode="decimal" defaultValue={amount} />}</div>
    </Form>
  );
}
export function Chosen({ path, dates }: { path: string; dates: { id: string; name: string }[] }) {
  return <ul className="plainlist">{dates.map((d) => <li key={d.id}><span>{d.name}</span><Act path={path} body={{ do: "chosen", id: d.id }}>They chose this</Act></li>)}</ul>;
}
