import { type ChangeRow, nextNumber, open, title, waiting } from "@/product/book";
import { NewChange } from "@/product/input";
import { api } from "@/server/api";
import { Oops } from "@/server/errors";
import { assertRoom } from "@/server/plans";

export const POST = api(async ({ ws, body }) => {
  const given = await body(NewChange);
  if (given.ticket.flown && given.ticket.groups.some((g) => g.flownFare === undefined)) throw new Oops(400, "Part of the ticket was flown. Enter what that part was worth.");
  assertRoom(ws.id, "changes");
  const change = ws.data.insert<ChangeRow>("change", { ...given, number: nextNumber(ws.id) });
  ws.record("change.added", title(change));
  return { change };
});
export const GET = api(({ ws }) => ({ changes: ws.data.list<ChangeRow>("change", { order: "number", desc: true }).map((r) => ({ id: r.id, number: r.number, family: r.family, route: r.route, status: r.status, waiting: waiting(open(r)) })) }));
