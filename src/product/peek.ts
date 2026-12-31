import { readRules } from "../engine/read.ts";
import { saying } from "./say.ts";

export type Peek = { said: { name: string; text: string }[]; unread: string[] };
/** The reading of a rule, short enough for the home page. */
export function peek(text: string): Peek {
  const r = readRules(text), seen = new Set<string>();
  return { said: r.conditions.map(saying).filter((s) => { const k = `${s.name}${s.text}`; return !seen.has(k) && seen.add(k); }).slice(0, 14), unread: r.unread.map((u) => u.quote.replace(/\s+/g, " ").slice(0, 220)) };
}
