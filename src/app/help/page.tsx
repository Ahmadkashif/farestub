import type { Metadata } from "next";
import Link from "next/link";
import { Site } from "@/product/shell";

export const metadata: Metadata = { title: "Help", description: "What the capital letters in a fare rule mean, and how to use Farestub." };
const words: [string, string][] = [
  ["TRAVEL FROM LAST STOPOVER", "The flight home, in most return tickets."],
  ["FARE ORIGIN", "The city where the ticket starts. Days are counted from the first flight there."],
  ["REISSUE / REVALIDATION", "Making a new ticket, or keeping the ticket and changing the date on it."],
  ["RESIDUAL", "What is left over when the new fare is lower."],
  ["FARE COMPONENT", "One part of the trip with its own fare. A return often has two."],
  ["ANY TIME", "Before and after the first flight."],
  ["WHICHEVER IS HIGHER", "Charge one of the two fees, the bigger one."],
];
export default function Page() {
  return (
    <Site wide>
      <section className="glossary"><div className="wrap"><h1>Help</h1><h2>What the capital letters mean</h2><dl>{words.map(([a, b]) => <div key={a}><dt><mark>{a}</mark></dt><dd>{b}</dd></div>)}</dl></div></section>
      <section className="answers"><div className="wrap">
        <nav aria-label="Questions"><ul>{[["rule", "The fare rule"], ["price", "The price"], ["family", "The family"], ["memo", "Debit memos"]].map(([id, n]) => <li key={id}><a href={`#${id}`}>{n}</a></li>)}</ul></nav>
        <div className="stack">
          <section id="rule"><h2>The fare rule</h2>
            <h3>Which part do I copy?</h3><p>Penalties, minimum stay, maximum stay, seasonality, blackouts, and day and time. Paste the whole rule if that is easier. We put the parts we don&apos;t need aside, and you can still see them.</p>
            <h3>It read something wrong</h3><p>Press &quot;Correct&quot; beside the condition, or take it out and add your own. Then confirm the rule again.</p>
            <h3>Two fares on one ticket?</h3><p>Paste the second rule under &quot;Another fare on the same ticket&quot;, and say which rule is for the way out and which for the return.</p>
            <h3>Is my rule text shared with anyone?</h3><p>No. It stays in your agency&apos;s own records. We don&apos;t build a library of fare rules from it.</p></section>
          <section id="price"><h2>The price</h2>
            <h3>Where do I get the new fare?</h3><p>From your reservation system, the way you do now. Type the base fare and the taxes for each passenger.</p>
            <h3>The way out is already flown</h3><p>Say so on the ticket. If your system priced only the flights that are left, choose that on the new date and type what the flown part cost.</p>
            <h3>A tax went down</h3><p>We don&apos;t hand it back unless you say the airline does. Open &quot;How we got there&quot; and press &quot;The airline gives this back&quot;.</p>
            <h3>Why does it ask me something?</h3><p>The rule doesn&apos;t say, and the answer changes the price. Your answer and your name go on the note.</p></section>
          <section id="family"><h2>The family</h2>
            <h3>What do they see?</h3><p>The route, the dates, the prices and until when they hold. They don&apos;t see the ticket&apos;s fare, your notes, the rule or the sum.</p>
            <h3>They picked the wrong date</h3><p>Press &quot;Go one step back&quot; on the change and make a new quote.</p></section>
          <section id="memo"><h2>Debit memos</h2>
            <h3>Can I fix a saved note?</h3><p>No. Save a new version. The old one stays, so the airline can see what you knew on the day.</p>
            <h3>Why can&apos;t I delete this change?</h3><p>The new ticket was issued, and an airline can ask about it much later. So only an owner can delete the change and its notes, also after a step back. The Workspace page shows who the owners are. An owner can make a second person an owner there, for days away.</p>
            <h3>How long do I have to answer?</h3><p>It depends on the airline and on how you report your sales. Look at the memo and the airline&apos;s own policy. We show how many days it has been open.</p>
            <p>Something else? <Link href="/contact">Write to us</Link>.</p></section>
        </div></div></section>
    </Site>
  );
}
