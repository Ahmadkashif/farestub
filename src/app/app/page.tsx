import type { Metadata } from "next";
import Link from "next/link";
import { pretty } from "@/engine/days";
import { type Change, type ChangeRow, open, turn, waiting } from "@/product/book";
import { pageWorkspace } from "@/server/page";

export const metadata: Metadata = { title: "Changes" };
const groups = [["us", "Your move"], ["them", "Waiting for someone else"], ["done", "Finished"]] as const;

export default async function Page({ searchParams }: PageProps<"/app">) {
  const ws = await pageWorkspace(), q = String((await searchParams).q ?? "").trim().toLowerCase().slice(0, 80);
  const all = ws.data.list<ChangeRow>("change", { order: "number", desc: true, limit: 2000 }), hit = q ? all.filter((r) => `${r.number} ${r.family} ${r.route} ${r.ticket_number} ${r.phone}`.toLowerCase().includes(q)) : all, cs = hit.map(open);
  return (
    <>
      <div className="head"><h1>Changes</h1><Link className="button primary" href="/app/new">Start a change</Link></div>
      {all.length > 8 && <form className="find" role="search"><label htmlFor="q">Find a change</label><div className="row"><input id="q" name="q" type="search" defaultValue={q} placeholder="Name, route, phone or ticket number" maxLength={80} /><button type="submit">Find</button></div></form>}
      {!all.length && <div className="firstrun"><h2>No changes yet</h2><p>Someone wants another date on a ticket you sold? Have two things ready: the ticket, and the fare rule from your reservation system or your consolidator.</p><p><Link href="/app/new">Start with the ticket</Link></p></div>}
      {q && !cs.length && <p>Nothing matches “{q}”. <Link href="/app">See all changes</Link></p>}
      {groups.map(([id, name]) => { const list = cs.filter((c) => turn(c) === id); return list.length > 0 && <section key={id} aria-labelledby={id}><h2 id={id}>{name} <span className="quiet">{list.length}</span></h2><ul className={`stubs ${id}`}>{list.map((c) => <Stub key={c.row.id} c={c} />)}</ul></section>; })}
    </>
  );
}
function Stub({ c }: { c: Change }) {
  const { row, ticket: t } = c, chosen = c.quote?.offers.find((o) => o.id === row.chosen) ?? c.options.find((o) => o.id === row.chosen);
  return (
    <li><Link href={`/app/c/${row.id}`}>
      <span className="no"><span className="vh">Change </span>{row.number}</span>
      <span className="who"><strong>{row.family}</strong><span>{row.route}</span></span>
      <span className="when num">{pretty(t.back ?? t.out)}{chosen && <> <span className="vh">moved to</span><b>{pretty(chosen.back ?? chosen.out)}</b></>}</span>
      <span className="state">{waiting(c)}</span>
    </Link></li>
  );
}
