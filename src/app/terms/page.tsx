// DRAFT. A lawyer must check this page before launch. See STATUS.md.
import type { Metadata } from "next";
import { Site } from "@/product/shell";
export const metadata: Metadata = { title: "Terms", description: "The terms for using Farestub." };
export default function Page() {
  return (
    <Site text><h1>Terms</h1>
      <h2>What Farestub is</h2><p>A tool that reads the fare rule you paste, works out the price of a date change and keeps a record. It is not a reservation system, not a travel agency and not part of any airline.</p>
      <h2>What you check</h2><p>You compare each condition with the words of the rule and confirm it. You take the new fare from your own system. You decide what to charge.</p>
      <h2>What the airline decides</h2><p>The airline may read its rule in another way or send a debit memo. A saved note is your evidence. It is not a promise that the airline accepts it.</p>
      <h2>Fare rules you paste</h2><p>They belong to the airline or to the company that publishes them. Paste only text you are allowed to see, for your own tickets.</p>
      <h2>Your data</h2><p>It stays yours. Tell your customers that you keep it. You can download or delete it at any time.</p>
      <h2>Paying and stopping</h2><p>Plans are paid monthly in advance. You can stop on any day, and the plan ends with the month you paid for.</p>
      <h2>Fair use</h2><p>Don&apos;t try to break in, overload the service, or write a note you know is false.</p>
      <h2>Our responsibility</h2><p>This part needs our lawyer&apos;s wording before launch.</p></Site>
  );
}
