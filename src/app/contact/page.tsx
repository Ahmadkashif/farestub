import type { Metadata } from "next";
import Link from "next/link";
import { ContactForm } from "@/client/contact";
import { Site } from "@/product/shell";
export const metadata: Metadata = { title: "Contact", description: "Write to Farestub with a question, or tell us about a rule it read wrong." };
export default function Page() {
  return (
    <Site><div className="letter"><div className="stack"><h1>Write to us</h1><p className="lead">A question, a language your families need, or a rule we read wrong.</p><ContactForm /></div>
      <aside><h2>If we read a rule wrong</h2><p>Send the one sentence, and what it means at your desk:</p><p className="gds"><mark>CHARGE THE HIGHEST FEE OF ALL CHANGED FARE COMPONENTS</mark></p><p>&quot;Two fares, both flights move. We charge the bigger fee once.&quot;</p><p>Leave out names, phone numbers and ticket numbers. Please don&apos;t send a whole fare rule, it belongs to the airline.</p><p>How to use Farestub is in <Link href="/help">Help</Link>.</p></aside></div></Site>
  );
}
