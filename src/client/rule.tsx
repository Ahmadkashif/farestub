"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { pretty, readDay, weekdays } from "@/engine/days";
import { show } from "@/engine/money";
import { amounts, type Say } from "@/engine/read";
import { nameOfDay, saying, topicName } from "@/product/say";
import type { RuleText } from "@/product/book";
import { Field, Form } from "./form";
import { Act, Area, type Choice, Pick } from "./parts";
import { send } from "./send";

type V = Record<string, string>;
const sample = "PENALTIES\n  CHANGES\n    BEFORE DEPARTURE\n      CHARGE USD 150.00 FOR REISSUE/REVALIDATION.\n    AFTER DEPARTURE\n      CHARGE USD 200.00 FOR REISSUE/REVALIDATION.";
const covers: Choice[] = [{ id: "both", name: "Both flights" }, { id: "out", name: "Only the way out" }, { id: "back", name: "Only the return" }];
export function PasteRule({ path, move, oneWay, button = "Read the rule", label = "Fare rule text" }: { path: string; move: Record<string, unknown>; oneWay?: boolean; button?: string; label?: string }) {
  const router = useRouter();
  return (
    <Form button={button} className="wide" action={async (v, f) => { await send(path, { ...move, text: v.text, ...(v.way ? { way: v.way } : {}) }, "PATCH"); f.reset(); router.refresh(); }}>
      <Area label={label} name="text" rows={8} required spellCheck={false} className="gds" placeholder={sample} hint="The part with penalties, stay, season and blackout dates, or the consolidator's sheet for this fare. One fare at a time." />
      {move.do === "rule-add" && !oneWay && <Pick label="Which flights does this fare cover?" name="way" options={covers} />}
    </Form>
  );
}

const kinds: Choice[] = [["change", "Change fee"], ["noshow", "No-show fee"], ["noshow-with", "No-show fee and change fee together"], ["highest", "Only the highest fee when two fares change"], ["lower", "A lower new fare"], ["min", "Minimum stay"], ["max", "Maximum stay"], ["season", "Season"], ["blackout", "Blackout dates"], ["days", "Days of the week"], ["travel", "Travel dates"], ["advance", "Buy ahead"], ["validity", "Life of the ticket"], ["child", "Children and infants"], ["reprice", "Which fares to use"], ["difference", "Passenger pays the fare difference"], ["each", "Fee for every change"], ["waiver", "Fee waived after a death"], ["none", "No limit"]].map(([id, name]) => ({ id, name }));
const when: Choice[] = [{ id: "any", name: "At any time" }, { id: "before", name: "Before the first flight" }, { id: "after", name: "After the first flight" }];
const ways: Choice[] = [{ id: "both", name: "Both flights" }, { id: "out", name: "The way out" }, { id: "back", name: "The return" }, { id: "unsaid", name: "The text doesn't say" }];
const units: Choice[] = [{ id: "day", name: "days" }, { id: "month", name: "months" }, { id: "hour", name: "hours" }, ...weekdays.map((_, i) => ({ id: `w${i}`, name: `first ${nameOfDay(i)}` }))];
const from: Choice[] = [{ id: "departure", name: "Departure" }, { id: "arrival", name: "Arrival" }];
const yes = (a: string, b: string): Choice[] => [{ id: "yes", name: a }, { id: "no", name: b }];
const fee = (text: string) => { const t = text.trim().toUpperCase(); if (!t || /^(FREE|0)$/.test(t)) return []; const a = amounts(t); if (!a.length) throw new Error("Write the fee with its currency, such as USD 150."); return a; };
const list = (text: string) => { const out = text.split("\n").filter((l) => l.trim()).map((l) => { const [a, b] = l.toUpperCase().split(/ TO | - |\bTHROUGH\b/).map((x) => readDay(x.trim())); if (!a) throw new Error(`We can't read "${l.trim()}". Write 15 Dec 2027 to 5 Jan 2028.`); return { from: a, to: b ?? a }; }); if (!out.length) throw new Error("Write at least one range of dates."); return out; };
const stay = (v: V) => (v.unit.startsWith("w") ? { n: Number(v.unit[1]), unit: "weekday", from: v.from } : { n: Number(v.n), unit: v.unit, from: v.from });
/** Turns the form into a condition. The server checks it again. */
function sayOf(kind: string, v: V, f: HTMLFormElement, more: unknown[]): unknown {
  switch (kind) {
    case "change": return { kind, when: v.when, allowed: v.allowed === "yes", fees: v.allowed === "yes" ? fee(v.fee) : [], per: v.per };
    case "noshow": return { kind, when: v.when, allowed: v.allowed === "yes", fees: v.allowed === "yes" ? fee(v.fee) : [] };
    case "noshow-with": return { kind, how: v.how };
    case "lower": return { kind, result: v.result };
    case "min": return { kind, stay: [stay(v), ...more] };
    case "max": return { kind, stay: stay(v) };
    case "season": case "blackout": return { kind, ranges: list(v.ranges), way: v.way };
    case "days": return { kind, days: new FormData(f).getAll("days").map(Number), way: v.way };
    case "travel": if (!v.first && !v.last) throw new Error("Give at least one date."); return { kind, ...(v.first ? { from: v.first } : {}), ...(v.last ? { until: v.last } : {}) };
    case "advance": return { kind, days: Number(v.n) };
    case "validity": return { kind, months: Number(v.n) };
    case "child": return { kind, who: v.who, free: v.free === "yes" };
    case "reprice": return { kind, when: v.when, fares: v.fares };
    case "none": return { kind, of: v.of };
    default: return { kind };
  }
}
function ConditionForm({ path, rule, id, old, quote, settle, close }: { path: string; rule: string; id?: string; old?: Say; quote?: string; settle?: string; close: () => void }) {
  const router = useRouter(), [kind, setKind] = useState<string>(old?.kind ?? "change"), o = (old?.kind === kind ? old : undefined) as (Say & Record<string, never>) | undefined, x = o as unknown as Record<string, unknown> | undefined;
  const s = (o?.kind === "min" ? o.stay[0] : o?.kind === "max" ? o.stay : undefined) as { n: number; unit: string; from: string } | undefined;
  const fees = (x?.fees as { amount: number; currency: string }[] | undefined)?.map((m) => show(m.amount, m.currency)).join(" or ") ?? "", num = (label: string, max: number, v?: unknown) => <Field label={label} name="n" type="number" min={0} max={max} defaultValue={v as number | undefined} />;
  return (
    <Form key={kind} button={old ? "Save the correction" : "Add this condition"} className="condition-form" action={async (v, f) => {
      const say = sayOf(kind, v, f, o?.kind === "min" ? o.stay.slice(1) : []);
      await send(path, { do: "condition-set", rule, ...(id ? { id } : {}), say, ...(quote ? { quote } : {}) }, "PATCH");
      if (settle) await send(path, { do: "settle", rule, id: settle, how: "added" }, "PATCH");
      close(); router.refresh();
    }}>
      {quote && <blockquote><mark>{quote}</mark></blockquote>}
      <div className="grid3">
        <Pick label="What does it say?" name="kind" options={kinds} value={kind} onPick={setKind} />
        {(kind === "change" || kind === "noshow") && <><Pick label={kind === "change" ? "Changes" : "Changes after a no-show"} name="allowed" options={yes("Allowed", "Not allowed")} value={o && !x!.allowed ? "no" : "yes"} /><Field label="Fee" name="fee" required={false} defaultValue={fees} placeholder="USD 150" hint="Empty means free." /></>}
        {(kind === "change" || kind === "noshow" || kind === "reprice") && <Pick label="When" name="when" options={when} value={x?.when as string} />}
        {kind === "change" && <Pick label="Charged" name="per" options={[{ id: "unsaid", name: "Once for the ticket" }, { id: "direction", name: "For each direction changed" }]} value={x?.per === "direction" ? "direction" : "unsaid"} />}
        {kind === "noshow-with" && <Pick label="How do they go together?" name="how" options={[{ id: "add", name: "Both are charged" }, { id: "higher", name: "The higher of the two" }, { id: "only", name: "Only the no-show fee" }]} value={x?.how as string} />}
        {kind === "lower" && <Pick label="What happens to the rest?" name="result" options={[{ id: "lost", name: "It is lost" }, { id: "refund", name: "It counts toward the fees" }, { id: "no", name: "A lower fare isn't allowed" }]} value={x?.result as string} />}
        {(kind === "min" || kind === "max") && <><Pick label="Counted in" name="unit" options={units} value={s ? (s.unit === "weekday" ? `w${s.n}` : s.unit) : "day"} /><Field label="How many" name="n" type="number" min={0} max={400} required={false} defaultValue={s && s.unit !== "weekday" ? s.n : undefined} hint={o?.kind === "min" && o.stay.length > 1 ? "The other parts of this minimum stay are kept." : "Not needed for a weekday."} /><Pick label="After" name="from" options={from} value={s?.from} /></>}
        {(kind === "season" || kind === "blackout") && <Area label="Dates, one range on each line" name="ranges" rows={2} required max={1000} placeholder="15 Dec 2027 to 5 Jan 2028" defaultValue={((x?.ranges as { from: string; to: string }[]) ?? []).map((r) => `${pretty(r.from)} to ${pretty(r.to)}`).join("\n")} hint="Without a year it holds every year." />}
        {(kind === "season" || kind === "blackout" || kind === "days") && <Pick label="For" name="way" options={ways} value={x?.way as string} />}
        {kind === "travel" && <><Field label="Travel from" name="first" type="date" required={false} defaultValue={x?.from as string} /><Field label="Travel until" name="last" type="date" required={false} defaultValue={x?.until as string} /></>}
        {kind === "advance" && num("Days before the flight", 365, x?.days)}{kind === "validity" && num("Months", 36, x?.months ?? 12)}
        {kind === "child" && <><Pick label="Who" name="who" options={[{ id: "child", name: "Children" }, { id: "infant", name: "Infants" }, { id: "both", name: "Children and infants" }]} value={x?.who as string} /><Pick label="They pay" name="free" options={yes("No change fee", "Less than an adult")} value={o && !x!.free ? "no" : "yes"} /></>}
        {kind === "reprice" && <Pick label="Fares" name="fares" options={[{ id: "today", name: "Today's fares" }, { id: "issue", name: "The fares of the day of issue" }]} value={x?.fares as string} />}
        {kind === "none" && <Pick label="No limit on" name="of" options={[{ id: "min", name: "Minimum stay" }, { id: "max", name: "Maximum stay" }, { id: "season", name: "Season" }, { id: "blackout", name: "Blackout dates" }, { id: "days", name: "Days of the week" }, { id: "travel", name: "Travel dates" }]} value={x?.of as string} />}
      </div>
      {kind === "days" && <fieldset><legend>Allowed days</legend><div className="checks">{weekdays.map((_, i) => <label key={i} className="check"><input type="checkbox" name="days" value={i} defaultChecked={(x?.days as number[] | undefined)?.includes(i)} />{nameOfDay(i)}</label>)}</div></fieldset>}
      <button type="button" className="plain" onClick={close}>Close without saving</button>
    </Form>
  );
}

/** What was read, beside the exact words. Nothing counts until a person has gone through it and put their name to it. */
export function RuleCard({ path, rule: r, locked, covers: c, me, drop }: { path: string; rule: RuleText; locked: boolean; covers: string; me: string; drop?: boolean }) {
  const [edit, setEdit] = useState(""), left = r.unread.filter((u) => !u.settled), close = () => setEdit("");
  return (
    <details className="rulecard" open={!r.by}>
      <summary><span className="covers"><b>{c}</b> {r.by ? <span className="signed">Confirmed by {r.by}, {pretty(r.at.slice(0, 10))}</span> : left.length ? <span className="needs">{left.length} {left.length === 1 ? "sentence" : "sentences"} to settle</span> : <span className="needs">Not confirmed yet</span>}</span>{r.by && <span className="brief">{[...new Set(r.conditions.map((x) => { const s = saying(x); return `${s.name}: ${s.text[0].toLowerCase() === s.text[0] || /^[A-Z]{3} /.test(s.text) ? s.text : s.text[0].toLowerCase() + s.text.slice(1)}`; }))].join(". ")}.</span>}</summary>
      {left.length > 0 && !locked && <div className="unread"><h3>We could not read {left.length === 1 ? "this sentence" : "these sentences"}. You decide.</h3><ul>{left.map((u) => (
        <li key={u.id}><blockquote><mark>{u.quote}</mark></blockquote><p className="quiet">From the part about {topicName[u.about]}.</p>
          {edit === u.id ? <ConditionForm path={path} rule={r.id} quote={u.quote} settle={u.id} close={close} /> : <div className="row"><Act path={path} body={{ do: "settle", rule: r.id, id: u.id, how: "none" }}>Doesn&apos;t change this ticket</Act><button type="button" onClick={() => setEdit(u.id)}>Write down what it says</button></div>}</li>))}</ul></div>}
      {r.conditions.length > 0 ? <ul className="conditions">{r.conditions.map((x) => { const s = saying(x); return (
        <li key={x.id}>{edit === x.id
          ? <ConditionForm path={path} rule={r.id} id={x.id} old={x} close={close} />
          : <><div><h3>{s.name}</h3><p>{s.text}</p>{x.by && <p className="quiet">Written by {x.by}</p>}</div><blockquote>{x.quote ? <mark>{x.quote}</mark> : "Not in the pasted text"}</blockquote>
            {!locked && <div className="tools"><button type="button" className="plain" onClick={() => setEdit(x.id)}>Correct<span className="vh"> {s.name}, {s.text}</span></button><Act path={path} body={{ do: "condition-remove", rule: r.id, id: x.id }} label={`Take out ${s.name}, ${s.text}`}>Take out</Act></div>}</>}</li>); })}</ul>
        : <p>We found no condition in this text that we can use. Add what it says, or paste another part.</p>}
      {!locked && (edit === "new" ? <ConditionForm path={path} rule={r.id} close={close} /> : <button type="button" className="plain" onClick={() => setEdit("new")}>Add a condition we missed</button>)}
      {!locked && !r.by && <div className="sign">{left.length ? <p>Settle every sentence first. Then you can confirm the rule.</p> : <><p>Compare each line with the words beside it. Your name goes on the saved note.</p><Act path={path} body={{ do: "sign", rule: r.id }} primary>{`I read it. Confirm as ${me}`}</Act></>}</div>}
      <details className="more"><summary>The pasted text, and what we left aside</summary><div className="stack">
        {r.refunds.length > 0 && <div><h3>About refunds, not changes</h3><ul>{r.refunds.map((q, i) => <li key={i}>{q}</li>)}</ul></div>}
        {r.left.length > 0 && <p>Parts we don&apos;t use for a date change: {r.left.map((q) => q.toLowerCase()).join(", ")}.</p>}
        {r.unread.some((u) => u.settled) && <div><h3>Settled sentences</h3><ul className="plainlist">{r.unread.filter((u) => u.settled).map((u) => <li key={u.id}><span>{u.quote} <small>{u.settled!.how === "added" ? "Added as a condition" : "Doesn't change this ticket"}, {u.settled!.by}</small></span>{!locked && <Act path={path} body={{ do: "settle", rule: r.id, id: u.id, how: "undo" }}>Open again</Act>}</li>)}</ul></div>}
        <pre className="gds">{r.text}</pre>{drop && !locked && <Act path={path} body={{ do: "rule-remove", rule: r.id }}>Take this rule out</Act>}</div></details>
    </details>
  );
}
