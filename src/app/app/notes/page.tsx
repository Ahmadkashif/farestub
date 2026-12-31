import type { Metadata } from "next";
import Link from "next/link";
import { pretty } from "@/engine/days";
import { show } from "@/engine/money";
import type { NoteRow } from "@/product/book";
import type { NoteBody } from "@/product/notes";
import { pageWorkspace } from "@/server/page";

export const metadata: Metadata = { title: "Notes" };
export default async function Page() {
  const ws = await pageWorkspace(), notes = ws.data.list<NoteRow>("note", { desc: true, limit: 2000 });
  return (
    <>
      <h1>Notes</h1>
      <p>A note holds the rule words, the name of the person who confirmed them, and every step of the sum. Nobody can change it once it is saved.</p>
      {!notes.length && <p>No notes yet. Farestub saves one when you mark a new ticket as issued. You can also save one from any priced date.</p>}
      {notes.length > 0 && <div className="scroll"><table><thead><tr><th scope="col">Change</th><th scope="col">New dates</th><th scope="col">Collected</th><th scope="col">Saved</th><th scope="col">Note</th></tr></thead><tbody>{notes.map((n) => { const b = JSON.parse(n.body) as NoteBody; return (
        <tr key={n.id}><th scope="row"><Link href={`/app/c/${n.change_id}`}>{b.number}, {b.family}</Link></th><td>{b.now}</td><td>{b.back ? `${show(b.back, b.currency)} left over` : show(b.total, b.currency)}</td><td>{pretty(b.madeOn)}, {b.madeBy}</td><td><a href={`/api/notes/${n.id}`} target="_blank" rel="noreferrer">Version {n.version}<span className="vh"> for {b.family}</span></a></td></tr>); })}</tbody></table></div>}
    </>
  );
}
