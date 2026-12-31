import Link from "next/link";
import type { ReactNode } from "react";
import { Menu } from "@/client/menu";
import { Logo } from "./logo";

export const pages = [["/how-it-works", "How it works"], ["/method", "How we tested it"], ["/pricing", "Pricing"], ["/help", "Help"]] as const;
export function SiteHead({ quiet, red }: { quiet?: boolean; red?: boolean }) {
  return (
    <header className={`site-head${red ? " red" : ""}`}><div className="wrap">
      <Link className="mark" href="/"><Logo /></Link>
      {!quiet && <Menu>{pages.map(([to, name]) => <Link key={to} href={to}>{name}</Link>)}<Link href="/sign-in">Sign in</Link></Menu>}
    </div></header>
  );
}
export function SiteFoot() {
  return (
    <footer className="site-foot"><div className="wrap">
      <p>Farestub reads the rule you paste and does the sum. It sells no tickets, looks up no fares and is not part of any airline. The airline decides in the end.</p>
      <nav aria-label="Footer"><ul>{[...pages, ["/contact", "Contact"], ["/privacy", "Privacy"], ["/terms", "Terms"]].map(([to, name]) => <li key={to}><Link href={to} prefetch={false}>{name}</Link></li>)}</ul></nav>
    </div></footer>
  );
}
/** A website page. `narrow` is for forms, `text` for reading, `wide` lays itself out. */
export function Site({ children, narrow, text, wide, red }: { children: ReactNode; narrow?: boolean; text?: boolean; wide?: boolean; red?: boolean }) {
  return <><a className="skip" href="#main">Skip to content</a><SiteHead quiet={narrow} red={red} /><main id="main" tabIndex={-1}>{wide ? children : <div className="wrap"><div className={`page${narrow ? " narrow" : ""}${text ? " text" : ""}`}>{children}</div></div>}</main><SiteFoot /></>;
}
