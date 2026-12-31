"use client";
import { useId, useRef, useState } from "react";
import type { Peek } from "@/product/peek";

/** Paste a rule and see what is read. The reader loads the first time it is used and runs in the browser. */
export function Try({ start, first }: { start: string; first: Peek }) {
  const id = useId(), [r, setR] = useState(first), [text, setText] = useState(start), wait = useRef<ReturnType<typeof setTimeout>>(undefined);
  const run = (t: string) => { setText(t); clearTimeout(wait.current); wait.current = setTimeout(async () => { const { peek } = await import("@/product/peek"); setR(peek(t)); }, 250); };
  return (
    <div className="tryit">
      <div className="slip"><label htmlFor={id}>Fare rule text</label><textarea id={id} className="gds" rows={17} maxLength={20000} spellCheck={false} value={text} onChange={(e) => run(e.target.value)} aria-describedby={`${id}h`} /><small id={`${id}h`}>Replace it with your own. Nothing you paste here leaves this page.</small></div>
      <div className="readout" aria-live="polite">
        {!r.said.length && !r.unread.length && <p>No rule found in this text yet.</p>}
        <dl>{r.said.map((s, i) => <div key={i}><dt>{s.name}</dt><dd>{s.text}</dd></div>)}</dl>
        {r.unread.length > 0 && <div className="flag need"><p><b>{r.unread.length === 1 ? "One sentence" : `${r.unread.length} sentences`} for you to decide</b></p><ul>{r.unread.slice(0, 5).map((u, i) => <li key={i}><mark>{u}</mark></li>)}</ul></div>}
      </div>
    </div>
  );
}
