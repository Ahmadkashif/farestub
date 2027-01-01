import type { Metadata } from "next";
import { NewChange } from "@/client/ticket-form";
import { plain } from "@/engine/money";
import { type ChangeRow, open } from "@/product/book";
import { pageWorkspace } from "@/server/page";
import { today } from "@/server/zone";

export const metadata: Metadata = { title: "Start a change" };
export default async function Page() {
  const ws = await pageWorkspace(), [last] = ws.data.list<ChangeRow>("change", { order: "number", desc: true, limit: 1 });
  // The office usually charges the same service fee as last time.
  return <><h1>Start a change</h1><NewChange today={today(ws)} fee={last ? plain(last.agency_fee, open(last).ticket.currency) : "0"} /></>;
}
