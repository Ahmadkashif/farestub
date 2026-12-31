import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Do } from "@/client/account-forms";
import { Site } from "@/product/shell";

export const metadata: Metadata = { title: "How it works", description: "One ticket change in three parts: price it while they are on the phone, issue it when they choose, and answer the debit memo months later." };
type Shot = [string, string, number, number];
/** The same screen twice: as it looks on a laptop, and as it looks on a phone. The hidden one is never downloaded. */
const pic = ([src, alt, w, h]: Shot, sizes: string, [sw, sh]: [number, number]) => <><Image className="large" src={`/screens/${src}`} alt={alt} width={w} height={h} sizes={sizes} /><Image className="small" src={`/screens/${src.replace(".", "-phone.")}`} alt={alt} width={sw} height={sh} sizes="92vw" /></>;
export default function Page() {
  return (
    <Site wide>
      <section className="part first"><div className="wrap">
        <div className="tab"><h1>One change, three parts</h1><p>The pictures come from the sample agency. Its families and fares are made up. You can open it now.</p><Do path="/api/sample" then="/app">Open the sample agency</Do></div>
        <div className="sheet"><h2>While they are on the phone</h2>
          <div className="pair"><p><b>Paste the ticket.</b> Farestub picks out the dates, the fare and each tax. You check them.</p><p><b>Paste the fare rule.</b> It is the text you already open for every ticket. Each condition stands beside its own words, and anything we could not read waits for you in yellow.</p></div>
          {pic(["rule.webp", "A sentence Farestub could not read, in yellow, above the change fees it did read", 1400, 780], "(max-width: 900px) 92vw, 860px", [547, 866])}
          <p><b>Confirm the rule and add the dates they ask about.</b> Take the new fare from your reservation system. If the date is not allowed, you see which sentence stops it.</p>
          {pic(["dates.webp", "Two return dates: one is too early under the minimum stay, one costs USD 185.00", 1400, 1152], "(max-width: 900px) 92vw, 860px", [547, 1168])}
        </div></div></section>
      <section className="part"><div className="wrap">
        <div className="tab"><h2>When they choose</h2></div>
        <div className="sheet beside"><div className="stack"><p className="lead">Send the dates and prices in English, Spanish, French, Portuguese or Tagalog. They tap the one they want.</p><p>The link shows until when the prices hold. If you change anything after sending, it stops offering the old ones.</p><p>You issue the ticket in your own system, as you do today. Farestub does not book, take money or touch your reservation system.</p><p>When you issue, it saves the note.</p></div>
          <Image src="/screens/phone.webp" alt="The family's page on a phone, with two dates and their prices" width={576} height={1184} sizes="(max-width: 900px) 92vw, 340px" /></div></div></section>
      <section className="part"><div className="wrap">
        <div className="tab"><h2>Months later</h2></div>
        <div className="sheet"><div className="pair"><p><b>A debit memo comes.</b> Write down its number, the amount and the airline&apos;s reason. The list shows how many days each one has been open.</p><p><b>Answer it from the note.</b> The letter gives the dates, the exact rule words, each step of the sum and the person who confirmed them. You check it and send it yourself.</p></div>
          {pic(["answer.webp", "An answer to a made-up debit memo, with the words of the fare rule in quotes", 1400, 705], "(max-width: 900px) 92vw, 860px", [518, 756])}
          <h3>What it can&apos;t do</h3><ul><li>It doesn&apos;t know today&apos;s fares or if there are seats. You look those up.</li><li>It covers date changes. For a new route or a refund, use your usual way.</li><li>It can&apos;t promise that the airline agrees. The saved words are your evidence, and the airline still decides.</li></ul>
          <p><Link className="button primary" href="/sign-up">Price a change free</Link></p></div></div></section>
    </Site>
  );
}
