import Link from "next/link";
import { product } from "@config";
import { Calendar } from "@/client/calendar";
import { Do } from "@/client/account-forms";
import { Try } from "@/client/try";
import { htmlLang, type Lang, longDay, priceLine, words } from "@/engine/quote";
import { demoMonth, demoRule } from "@/product/demo";
import { peek } from "@/product/peek";
import { Site } from "@/product/shell";

const start = `PENALTIES
  CANCELLATIONS
    ANY TIME
      TICKET IS NON-REFUNDABLE.
  CHANGES
    BEFORE DEPARTURE
      CHARGE USD 100.00 FOR REISSUE/REVALIDATION.
    AFTER DEPARTURE
      CHARGE USD 200.00 FOR REISSUE/REVALIDATION.
    CHARGE USD 250.00 FOR NO-SHOW.
         NOTE -
          NO-SHOW FEE OR CHANGE FEE WHICHEVER IS HIGHER.
          CHANGES TO A PROMOTIONAL CLASS ARE NOT ALLOWED.
SEASONALITY
  OUTBOUND - PERMITTED 01AUG THROUGH 25AUG.
MAXIMUM STAY
  TRAVEL FROM LAST STOPOVER MUST COMMENCE NO LATER THAN
  2 MONTHS AFTER DEPARTURE FROM FARE ORIGIN.`;
const offer = { id: "a", out: "2027-08-05", back: "2027-08-26", total: 18500, credit: 0 }, tongues: Lang[] = ["es", "fr", "pt", "tl", "en"];
const [desk] = product.plans, quick = 11, of = 40;

export default function Home() {
  const m = demoMonth();
  return (
    <Site wide red>
      <section className="counter"><div className="wrap">
        <div className="pitch"><h1>The wedding moved. What does the new return cost?</h1>
          <div><p className="lead">For travel agents who sell net fares. Paste the fare rule, and see which dates are allowed, what each one costs, and the words that say so.</p>
            <div className="row"><Link className="button primary" href="/sign-up">Price a change free</Link><Do path="/api/sample" then="/app">Try it with sample data</Do></div></div></div>
        <Calendar blanks={m.blanks} days={m.days} rule={demoRule} />
        <p className="made-up">New York to Lagos, a made-up ticket with a made-up rule. Circle another day.</p>
      </div></section>

      <section className="reading"><div className="wrap">
        <div className="intro"><h2>It reads the capital letters, and says when it can&apos;t</h2><p className="lead">Text from the reservation system or a consolidator&apos;s sheet, both work. Every line it reads stays beside the exact words. A sentence it doesn&apos;t understand comes back to you as a question. You confirm the rule with your name before any price goes out.</p></div>
        <Try start={start} first={peek(start)} />
      </div></section>

      <section className="tongues"><div className="wrap">
        <h2>Send the price in the family&apos;s language</h2>
        <ul>{tongues.map((g) => <li key={g} lang={htmlLang[g]}><span>{words.back[g]}</span><b>{longDay(offer.back, g)}</b><em>{priceLine(offer, "USD", g)}</em></li>)}</ul>
        <p>Paste the message into WhatsApp, or let them pick a date from a link on their phone. They see their dates and prices. They don&apos;t see your notes, the rule or how the sum was made.</p>
      </div></section>

      <section className="carbon"><div className="wrap">
        <div className="copies" aria-hidden="true"><div className="copy under" /><div className="copy"><p>Change 9, note 1</p><dl><div><dt>Fare difference</dt><dd>0.00</dd></div><div><dt>Airline change fee</dt><dd>150.00</dd></div><div><dt>Our service fee</dt><dd>35.00</dd></div><div><dt>Total</dt><dd>USD 185.00</dd></div></dl><p><mark>CHARGE USD 150.00 FOR REISSUE/REVALIDATION</mark></p><p>Read and confirmed by Ada, 1 Jul 2027</p></div></div>
        <div className="stack"><h2>Keep the carbon copy</h2><p className="lead">Months later the airline sends a debit memo and says you collected too little. The rule on your screen may have changed by then.</p><p>Farestub saves a note when the new ticket goes out: the rule as it read that day, who confirmed it, every step of the sum. Nobody can edit it afterwards. From the note it writes your answer to the airline, for you to check and send.</p></div>
      </div></section>

      <section className="proof"><div className="wrap">
        <div><h2>We worked {of} changes by hand first</h2><p>Partly used tickets, no-shows, children, blackouts, two fares on one ticket. Then we compared.</p><p><Link href="/method">See how we tested it</Link>, and where it still needs you.</p></div>
        <figure><figcaption><b>{of} of {of}</b> Farestub</figcaption><div className="ticks" aria-hidden="true">{Array.from({ length: of }, (_, i) => <i key={i} className="on" />)}</div></figure>
        <figure><figcaption><b>{quick} of {of}</b> The quick sum: new fare less old fare, plus the first fee after “changes”</figcaption><div className="ticks" aria-hidden="true">{Array.from({ length: of }, (_, i) => <i key={i} className={i < quick ? "on" : ""} />)}</div></figure>
      </div></section>

      <section className="closing"><div className="wrap"><div className="bigstub"><p className="price"><b>${desk.monthly}</b> a month</p><div><h2>One desk, {desk.limits.changes} changes a month</h2><p>Start free for {product.trialDays} days, with {product.trial.limits.changes} changes a month. No card. <Link href="/pricing">See both plans</Link></p></div><Link className="button primary" href="/sign-up">Price a change free</Link></div></div></section>
    </Site>
  );
}
