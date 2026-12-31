"use client";
import { type PointerEvent, useRef, useState } from "react";
import type { DemoDay } from "@/product/demo";

const week = [["S", "Sunday"], ["M", "Monday"], ["T", "Tuesday"], ["W", "Wednesday"], ["T", "Thursday"], ["F", "Friday"], ["S", "Saturday"]];
/** Circle a day with the pen. Drag across the month, or press a day. */
export function Calendar({ blanks, days, rule }: { blanks: number; days: DemoDay[]; rule: string }) {
  const [n, setN] = useState(26), drag = useRef(false), d = days[n - 1], at = blanks + n - 1;
  const over = (e: PointerEvent) => { if (!drag.current) return; const el = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>("[data-n]"); if (el) setN(Number(el.dataset.n)); };
  const flat = (s: string) => s.replace(/\s+/g, " ").trim(), words = flat(d.quote).replace(/\.$/, "");
  // Find the sentence in the printed rule, whatever its line breaks.
  const m = words ? new RegExp(words.split(" ").map((w) => w.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&")).join("\\s+")).exec(rule) : null;
  return (
    <div className="booklet">
      <div className="month"><p className="month-name">August 2027</p>
        <div className="week" aria-hidden="true">{week.map(([s, l]) => <span key={l}>{s}</span>)}</div>
        <div className="squares" role="group" aria-label="Pick the new return" onPointerDown={() => { drag.current = true; }} onPointerUp={() => { drag.current = false; }} onPointerLeave={() => { drag.current = false; }} onPointerMove={over}>
          {days.map((x, i) => <button key={x.n} type="button" data-n={x.n} className={x.tone} style={i ? undefined : { gridColumnStart: blanks + 1 }} disabled={x.tone === "past"} aria-pressed={x.n === n} onClick={() => setN(x.n)}><b>{x.n}</b><span>{x.tone === "out" ? "out" : x.tone === "ticket" ? "ticket" : x.tone === "stop" ? "no" : x.short && `$${x.short}`}</span><span className="vh">, {x.name}{x.total ? `, ${x.total}` : ""}</span></button>)}
          <svg className="pen" viewBox="0 0 100 80" preserveAspectRatio="none" aria-hidden="true" style={{ "--c": at % 7, "--r": Math.floor(at / 7) } as React.CSSProperties}><path key={n} pathLength={1} d="M70 9C44 1 9 11 5 37c-4 27 24 38 50 36 26-1 43-16 40-38C92 13 62 3 34 9" /></svg>
        </div></div>
      <div className={`stubside ${d.tone}`} aria-live="polite">
        <p className="day">{d.name}</p><p className="total">{d.total}</p><p>{d.why}</p>
        {d.steps.length > 0 && <dl>{d.steps.map(([a, b]) => <div key={a}><dt>{a}</dt><dd>{b.replace("USD ", "$")}</dd></div>)}</dl>}
      </div>
      <div className="ruleslip"><p>{d.tone === "stop" ? "The words that stop it" : "The words behind it"}</p><pre className="gds">{m ? <>{rule.slice(0, m.index)}<mark key={m.index}>{m[0]}</mark>{rule.slice(m.index + m[0].length)}</> : rule}</pre></div>
    </div>
  );
}
