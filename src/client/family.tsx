"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { langs } from "@/engine/quote";
import { send } from "./send";

export function FamilyLang({ path, lang, label }: { path: string; lang: string; label: string }) {
  const router = useRouter(), [error, setError] = useState("");
  return <div role="group" aria-label={label} className="langs">{Object.entries(langs).map(([id, name]) => <button key={id} type="button" lang={id === "tl" ? "fil" : id} aria-pressed={id === lang} onClick={async () => { try { setError(""); await send(path, { do: "lang", lang: id }); router.refresh(); } catch (e) { setError((e as Error).message); } }}>{name}</button>)}<span role="alert">{error}</span></div>;
}
export function FamilyPick({ path, move, children, primary, label }: { path: string; move: object; children: string; primary?: boolean; label?: string }) {
  const router = useRouter(), [busy, setBusy] = useState(false), [error, setError] = useState("");
  return <span className="act"><button type="button" aria-label={label} className={primary ? "primary" : undefined} disabled={busy} onClick={async () => { setBusy(true); setError(""); try { await send(path, move); router.refresh(); } catch (e) { setError((e as Error).message); } setBusy(false); }}>{children}</button><span role="alert">{error}</span></span>;
}
