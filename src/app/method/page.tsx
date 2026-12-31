import type { Metadata } from "next";
import Link from "next/link";
import { Site } from "@/product/shell";

export const metadata: Metadata = { title: "How we tested it", description: "Forty ticket changes worked by hand and nine real fare rules read by a person, compared with Farestub and with the quick sum." };
const texts: [string, number][] = [["Turkish, Warsaw to Kuala Lumpur", 14], ["Delta, transatlantic", 5], ["LOT", 2], ["American", 1], ["United States to the Middle East", 1], ["Air China, Paris to Hong Kong", 0], ["EgyptAir, Entebbe to Dammam", 0], ["Emirates", 0], ["Jet Airways", 0]];
export default function Page() {
  return (
    <Site wide>
      <section className="exam"><div className="wrap"><div><h1>How we tested it</h1><p className="lead">Most desks know the quick sum: the new fare, less the old fare, plus the first fee after the word &quot;changes&quot;. We gave the same tickets to that sum and to Farestub.</p><p>The quick sum goes wrong in three ways:</p><ul className="reasons"><li>It never looks at the dates, so it prices a return the minimum stay forbids.</li><li>It takes the fee for before departure when the family has already flown.</li><li>It charges the same fee for everybody, the infant too.</li></ul></div>
        <div className="worked"><h2>One of the forty</h2><p>Two adults, a child and an infant fly out on 5 August. They want to come back on the 26th. The fee is USD 150.00 and the text says INFANT FREE OF CHARGE.</p>
          <table><thead><tr><th scope="col">Passenger</th><th scope="col">Fare goes up</th><th scope="col">Fee</th></tr></thead><tbody><tr><th scope="row">2 adults</th><td>200.00</td><td>300.00</td></tr><tr><th scope="row">1 child</th><td>75.00</td><td>150.00</td></tr><tr><th scope="row">1 infant</th><td>10.00</td><td>0.00</td></tr></tbody><tfoot><tr><th scope="row">By hand, and Farestub</th><td colSpan={2}>USD 735.00</td></tr><tr><th scope="row">Quick sum</th><td colSpan={2}><s>USD 885.00</s></td></tr></tfoot></table></div></div></section>
      <section className="result"><div className="wrap"><h2>Forty made-up changes, worked by hand</h2>
        <div className="versus"><p><b>40</b> of 40 right with Farestub</p><p><b>11</b> of 40 right with the quick sum</p><p><b>11</b> times the quick sum gave a price for a date the rule doesn&apos;t allow</p></div>
        <div className="duo"><p>For some of the forty, the right answer is a question, because the text doesn&apos;t settle it. A child discount with no figure is one. Farestub has to ask there, and a guess counts as wrong.</p>
        <p>The same author wrote the tickets, the answers and the program. So this shows that Farestub does the sum as we understand the rules. It doesn&apos;t show that every airline agrees.</p></div></div></section>
      <section className="result real"><div className="wrap"><div className="stack"><h2>Nine real fare rules</h2><p>Travelers and writers have put real rule texts online. We read nine and wrote down 47 facts: fees, stays, seasons and days. Then we let Farestub read them.</p><p>We kept the longest one, from Turkish, unread until the program was finished. On that first try Farestub had 10 of its 11 facts right. It missed that infants without a seat pay no fee. We fixed that, and today it has all 47. That last figure comes after the fixes, so expect less than perfect on a rule it has never seen.</p><p>For the change fee before and after the first flight, Farestub is right 18 times in 18. The first amount after &quot;changes&quot; is right 10 times in 18.</p></div>
        <div className="scroll" tabIndex={0} role="region" aria-label="Sentences left to a person"><table><caption>Sentences it handed back to a person</caption><thead><tr><th scope="col">Fare rule</th><th scope="col">Sentences</th></tr></thead><tbody>{texts.map(([n, k]) => <tr key={n}><th scope="row">{n}</th><td><i style={{ width: `${k * 0.55}rem` }} />{k}</td></tr>)}</tbody></table></div></div></section>
      <section className="result"><div className="wrap"><div className="who-decides"><h2>Where it still needs you</h2><ul>
        <li><b>The words.</b> You compare each condition with its sentence and confirm it with your name. Until then no quote goes out.</li>
        <li><b>The new fare.</b> You check that the fare is for sale and that its own rule fits.</li>
        <li><b>The silence.</b> When a rule doesn&apos;t say something, Farestub asks. Call the consolidator if you don&apos;t know.</li>
        <li><b>The exchange rate.</b> If the fee is in another currency, you type the rate your system uses.</li></ul>
        <p>Did it read a sentence wrong? <Link href="/contact">Tell us</Link>, but leave out names and ticket numbers.</p></div></div></section>
    </Site>
  );
}
