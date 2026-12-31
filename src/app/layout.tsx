import type { Metadata } from "next";
import type { ReactNode } from "react";
import { product } from "@config";
import { env } from "@/server/env";
import "./globals.css";

const description = "Paste the fare rule of a net fare ticket. Farestub tells you which new dates are allowed, what each one costs, and keeps the rule's words for the day a debit memo comes.";
export const generateMetadata = (): Metadata => ({
  metadataBase: new URL(env.appUrl), title: { default: `${product.name}: price a ticket change from the fare rule`, template: `%s | ${product.name}` }, description,
  openGraph: { type: "website", siteName: product.name, images: [{ url: "/share.png", width: 1200, height: 630, alt: "A calendar month with a price on each day, one day circled in pen, and the fare rule beside it" }] }, twitter: { card: "summary_large_image" },
});
export const viewport = { themeColor: "#c4172f" };
export default function Layout({ children }: { children: ReactNode }) {
  return <html lang="en"><head><link rel="preload" href="/fonts/sofia.woff2" as="font" type="font/woff2" crossOrigin="" /><link rel="preload" href="/fonts/sofia-xc.woff2" as="font" type="font/woff2" crossOrigin="" /></head><body>{children}</body></html>;
}
