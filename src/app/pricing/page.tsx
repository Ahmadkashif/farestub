import type { Metadata } from "next";
import Link from "next/link";
import { product } from "@config";
import { Site } from "@/product/shell";

const [desk, office] = product.plans, t = product.trial;
export const metadata: Metadata = { title: "Pricing", description: `$${desk.monthly} a month for ${desk.limits.changes} ticket changes, $${office.monthly} for ${office.limits.changes}. Free for ${product.trialDays} days, no card.` };
const room = (mb: number) => (mb >= 1000 ? `${mb / 1000} GB` : `${mb} MB`);
export default function Page() {
  return (
    <Site wide>
      <section className="fares"><div className="wrap">
        <h1>What it costs</h1>
        <ul>{[desk, office].map((p) => <li key={p.id} className={p.id}><div><h2>{p.name}</h2><p className="many"><b>{p.limits.changes}</b> changes a month</p><p>{p.limits.members} people, {room(p.limits.storageMb)} of files</p></div><div className="tear"><p className="price"><b>${p.monthly}</b> a month</p><Link className="button primary" href="/sign-up">Start free</Link></div></li>)}</ul>
        <p className="lead">Both start with {product.trialDays} free days, {t.limits.changes} changes a month, {t.limits.members} people and no card.</p>
      </div></section>
      <section className="terms-of"><div className="wrap">
        <table><caption>What counts, and what doesn&apos;t</caption><tbody>
          <tr><th scope="row">One change</th><td>One ticket you started, however many dates you price for it. It counts in the month you start it.</td></tr>
          <tr><th scope="row">Notes and debit memos</th><td>Free. They never count, even for a change from last year.</td></tr>
          <tr><th scope="row">In both plans</th><td>Everything. The five languages, the family link, the notes and the letters.</td></tr>
          <tr><th scope="row">If you stop</th><td>The plan ends with the month you paid for. You can still open your notes and download them.</td></tr>
          <tr><th scope="row">More than {office.limits.changes} a month</th><td><Link href="/contact">Write to us</Link> with the number.</td></tr>
        </tbody></table>
        <aside><h2>You may not need it</h2><p>If you make a few changes a month, there are free calculators online. They do the sum from numbers you type. You read the rule yourself, and you keep your own proof.</p><p>If your reservation system already reissues these tickets for you, keep using that. Ask it what happens with your net fares first.</p></aside>
      </div></section>
    </Site>
  );
}
