import { type ChangeRow, open, stale, title } from "@/product/book";
import { FamilyMove } from "@/product/input";
import { dates } from "@/product/moves";
import { visitor } from "@/server/api";
import { Oops } from "@/server/errors";
import { scoped } from "@/server/scoped";
import { today } from "@/server/zone";

/** The family picks one of the dates they were offered, or asks for a call. They can change nothing else. */
export const POST = visitor<ChangeRow>("change", async ({ visit, body }) => {
  const move = await body(FamilyMove), row = scoped(visit.workspaceId).get<ChangeRow>("change", visit.row.id), c = open(row), on = today({ id: visit.workspaceId });
  if (move.do === "lang") { visit.update({ lang: move.lang }); return; }
  if (!c.quote || !["quoted", "chosen"].includes(row.status)) throw new Oops(409, "The agency has already started on this ticket. Call them if you want another date.", "closed");
  if (move.do === "call") { visit.update({ chosen: "call", chosen_at: new Date().toISOString(), chosen_on: on, status: "chosen" }); visit.record("The family", "family.call", title(row)); return; }
  if (c.quote.until < on || stale(c)) throw new Oops(409, "These prices have ended. Ask the agency for new ones.", "ended");
  const offer = c.quote.offers.find((o) => o.id === move.id);
  if (!offer) throw new Oops(400, "Pick one of the dates on this page.");
  visit.update({ chosen: offer.id, chosen_at: new Date().toISOString(), chosen_on: on, status: "chosen" });
  visit.record("The family", "family.chose", `${title(row)}. ${dates(offer)}`);
});
