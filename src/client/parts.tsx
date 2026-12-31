"use client";
import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { send } from "./send";

export type Choice = { id: string; name: string };
export function Pick({ label, name, options, empty, hint, value, onPick }: { label: string; name: string; options: Choice[]; empty?: string; hint?: string; value?: string; onPick?: (v: string) => void }) {
  const id = useId();
  return <p data-part="field"><label htmlFor={id}>{label}</label><select id={id} name={name} required defaultValue={value ?? (empty ? "" : options[0].id)} onChange={(e) => onPick?.(e.target.value)} aria-describedby={hint ? `${id}-h` : undefined}>{empty && <option value="" disabled>{empty}</option>}{options.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</select>{hint && <small id={`${id}-h`}>{hint}</small>}</p>;
}
export function Area({ label, name, hint, max = 60_000, ...more }: { label: string; name: string; hint?: string; max?: number; rows?: number; placeholder?: string; defaultValue?: string; required?: boolean; spellCheck?: boolean; className?: string }) {
  const id = useId();
  return <p data-part="field"><label htmlFor={id}>{label}</label><textarea id={id} name={name} maxLength={max} aria-describedby={hint ? `${id}-h` : undefined} {...more} />{hint && <small id={`${id}-h`}>{hint}</small>}</p>;
}
/** One button that saves and draws the page again. */
export function Act({ path, body, method = "PATCH", children, primary, done, label }: { path: string; body: unknown; method?: string; children: string; primary?: boolean; done?: () => void; label?: string }) {
  const router = useRouter(), [error, setError] = useState(""), [busy, setBusy] = useState(false);
  return <span className="act"><button type="button" aria-label={label} className={primary ? "primary" : undefined} disabled={busy} onClick={async () => { setBusy(true); setError(""); try { await send(path, body, method); router.refresh(); done?.(); } catch (e) { setError((e as Error).message); } setBusy(false); }}>{children}</button><span role="alert">{error}</span></span>;
}
export function Copy({ text, children }: { text: string; children: string }) {
  const [say, setSay] = useState("");
  return <span className="act"><button type="button" onClick={async () => { try { await navigator.clipboard.writeText(text); setSay("Copied."); } catch { setSay("Select the text and copy it."); } }}>{children}</button><span role="status">{say}</span></span>;
}
