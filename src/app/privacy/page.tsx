// DRAFT. A lawyer must check this page before launch. See STATUS.md.
import type { Metadata } from "next";
import Link from "next/link";
import { Site } from "@/product/shell";
export const metadata: Metadata = { title: "Privacy", description: "What Farestub keeps, why, and how to download or delete it." };
export default function Page() {
  return (
    <Site text><h1>Privacy</h1>
      <h2>What we keep</h2><p>For agency staff: name, email and a scrambled form of the password. For each change: the family&apos;s name and phone, the route, dates, ticket number, fares and taxes, the fare rule you pasted, your quotes, notes and debit memos, and the files you upload. A log of who changed what. The network address and browser type of each sign-in.</p>
      <h2>What we do with it</h2><p>We use it to run Farestub for your agency, and for nothing else. We don&apos;t sell it, show ads or train models on it. Fare rules are read by our own program on our own server. They are not sent to an outside AI service, not shown to other agencies and not collected into a library.</p>
      <h2>The rule box on the home page</h2><p>What you paste there is read inside your own browser. It is not sent to us.</p>
      <h2>Who else sees it</h2><p>People your agency invites. Anyone with a change&apos;s link sees that quote&apos;s route, dates and prices. If you pay, Stripe handles the card and we never see the number. Our email provider sends account messages. Our hosting company stores the data.</p>
      <h2>Travelers</h2><p>The agency decides what to write down and answers your questions about it. Ask the agency to correct or delete it. You can also <Link href="/contact">write to us</Link>.</p>
      <h2>How long</h2><p>Until the agency deletes it. Sample agencies go after 24 hours. Deleting an agency deletes its changes, notes, files and history at once. Copies in backups go when those backups expire.</p>
      <h2>Your choices</h2><p>Download everything from the Agency page. Download or delete your own account from the Account page.</p>
      <h2>Cookies</h2><p>One cookie keeps you signed in. There are no tracking cookies.</p></Site>
  );
}
