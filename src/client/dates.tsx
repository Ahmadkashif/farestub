"use client";
import { useRouter } from "next/navigation";
import { type ReactNode, useState } from "react";
import { plain } from "@/engine/money";
import type { Ask, Tax, Ticket } from "@/engine/price";
import { taxText } from "@/engine/ticket";
import type { NewDate } from "@/product/book";
import { counted } from "@/product/say";
import { Field, Form } from "./form";
import { Act, Pick } from "./parts";
import { PasteRule } from "./rule";
import { send } from "./send";
import { amount, taxes } from "./ticket-form";

const rest = (all: Tax[], used: Tax[] = []) => all.map((t) => ({ ...t, amount: t.amount - (used.find((u) => u.code === t.code)?.amount ?? 0) })).filter((t) => t.amount > 0);
/** One new date with the fare and taxes the agent sees for it. */
export function DateForm({ path, ticket: t, old, close }: { path: string; ticket: Ticket; old?: NewDate; close?: () => void }) {
  const router = useRouter(), [fare, setFare] = useState<string>(old?.fare ?? "same"), [covers, setCovers] = useState<string>(old?.covers ?? "whole"), part = fare === "other" && covers === "rest", c = t.currency;
  return (
    <Form button={old ? "Save the date" : "Price this date"} className="wide" action={async (v) => {
      const date = { out: t.flown ? t.out : v.out, back: t.back ? v.back : null, fare, covers: part ? "rest" : "whole", groups: t.groups.map((g, i) => ({ fare: fare === "other" ? amount(v[`fare${i}`], c, "New fare") : g.fare, taxes: taxes(v[`tax${i}`] ?? "", c, "New taxes") })) };
      await send(path, old ? { do: "date-set", id: old.id, date } : { do: "date-add", date }, "PATCH"); close?.(); router.refresh();
    }}>
      <div className="grid3">
        {!t.flown && <Field label="New way out" name="out" type="date" defaultValue={old?.out ?? t.out} />}
        {t.back && <Field label="New return" name="back" type="date" defaultValue={old?.back ?? undefined} />}
        <Pick label="Is the same fare still for sale that day?" name="kind" options={[{ id: "same", name: "Yes, the same fare" }, { id: "other", name: "No, another fare" }]} value={fare} onPick={setFare} />
        {t.flown && fare === "other" && <Pick label="What does the new fare cover?" name="covers" options={[{ id: "whole", name: "The whole trip" }, { id: "rest", name: "Only the part not flown yet" }]} value={covers} onPick={setCovers} />}
      </div>
      {t.groups.map((g, i) => <div key={`${i}${part}`} className="grid2">
        {fare === "other" && <Field label={`New base fare, each${t.groups.length > 1 ? `, ${counted(g.kind, g.count)}` : ""}`} name={`fare${i}`} inputMode="decimal" defaultValue={old?.fare === "other" ? plain(old.groups[i].fare, c) : ""} hint={`In ${c}, as your reservation system shows it.`} />}
        <Field label={`Taxes that day, each${t.groups.length > 1 ? `, ${counted(g.kind, g.count)}` : ""}`} name={`tax${i}`} required={false} defaultValue={taxText(old && (old.covers === "rest") === part ? old.groups[i].taxes : part ? rest(g.taxes, g.flownTaxes) : g.taxes, c)} hint="Filled in from the ticket. Change what is different." />
      </div>)}
      {close && <button type="button" className="plain" onClick={close}>Close without saving</button>}
    </Form>
  );
}
export function AddDate({ path, ticket, first }: { path: string; ticket: Ticket; first: boolean }) {
  const [on, setOn] = useState(first);
  return on ? <div className="panel"><h3>Add a date</h3><DateForm path={path} ticket={ticket} close={() => setOn(false)} /></div> : <p><button type="button" onClick={() => setOn(true)}>Add a date</button></p>;
}
export function DateTools({ path, ticket, date, me, open: needs, children }: { path: string; ticket: Ticket; date: NewDate; me: string; open: boolean; children?: ReactNode }) {
  const [on, setOn] = useState<"" | "edit" | "rule">("");
  return (
    <div className="tools">
      {needs && on !== "rule" && <div className="flag need"><p>This date uses another fare, with its own stay, season and days.</p><div className="row"><button type="button" onClick={() => setOn("rule")}>Paste that fare&apos;s rule</button><Act path={path} body={{ do: "date-checked", id: date.id }}>{`I checked it myself. Sign as ${me}`}</Act></div></div>}
      {on === "rule" && <div className="panel"><PasteRule path={path} move={{ do: "date-rule", id: date.id }} label="Rule of the new fare" /><button type="button" className="plain" onClick={() => setOn("")}>Close</button></div>}
      {on === "edit" ? <div className="panel"><DateForm path={path} ticket={ticket} old={date} close={() => setOn("")} /></div> : <div className="row"><button type="button" className="plain" onClick={() => setOn("edit")}>Change this date</button><Act path={path} body={{ do: "date-remove", id: date.id }}>Take it out</Act>{children}</div>}
    </div>
  );
}
/** A question the rule text leaves open. One answer counts for every date it touches. */
export function Question({ path, ask: a, cur }: { path: string; ask: Ask; cur: string }) {
  const router = useRouter();
  return (
    <li className="question"><h3>{a.why}</h3>{a.quote && <blockquote><mark>{a.quote}</mark></blockquote>}
      {a.choices.length > 0 && <div className="row">{a.choices.map((c) => <Act key={c.value} path={path} body={{ do: "answer", key: a.key, value: c.value }}>{c.label}</Act>)}</div>}
      {a.number && <Form button="Save the answer" className="inline" action={async (v) => { await send(path, { do: "answer", key: a.key, value: v.n.trim() }, "PATCH"); router.refresh(); }}><Field label={a.number === "rate" ? `${cur} for one ${a.key.slice(5)}` : "Percent of the adult fee, 0 to 100"} name="n" inputMode="decimal" maxLength={20} autoComplete="off" /></Form>}
    </li>
  );
}
