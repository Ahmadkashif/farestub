import { type ChangeRow, type NoteRow, title } from "@/product/book";
import { assertCanDelete } from "@/product/finished";
import { Move } from "@/product/input";
import { make } from "@/product/moves";
import { saveNote } from "@/product/notes";
import { api } from "@/server/api";
import { db } from "@/server/db";
import { stopShare } from "@/server/share";

/** One move at a time: { do: "rule-add", text: "..." }. */
export const PATCH = api(async ({ ws, params, body }) => {
  const move = await body(Move);
  return db().transaction(() => {
    // Read after the wait, inside the transaction, so two people never undo each other.
    const row = ws.data.get<ChangeRow>("change", params.id, "That change"), { set, what, subject } = make(row, move, ws.user.name);
    // The note is what answers a debit memo, so a new ticket never goes out without one.
    if (move.do === "reissued" && !ws.data.list<NoteRow>("note", { where: { change_id: row.id, option_id: row.chosen } }).length) saveNote(ws, row, row.chosen!, ws.user.name, move.on);
    const change = ws.data.update<ChangeRow>("change", row.id, set);
    const part = (r: ChangeRow) => Object.fromEntries(Object.keys(set).map((k) => [k, r[k as keyof ChangeRow]]));
    ws.record(`change.${what}`, subject ? `${title(change)}. ${subject}` : title(change), ...(move.do === "about" ? [part(row), part(change)] : []));
    return { change };
  })();
});
export const DELETE = api(({ ws, params }) => {
  const row = ws.data.get<ChangeRow>("change", params.id, "That change");
  assertCanDelete(ws, row, `The new ticket for ${row.family} was issued, so its notes are kept for the airline.`, "delete this change");
  stopShare(ws, "change", row.id);
  ws.data.remove("change", row.id);
  ws.record("change.deleted", title(row));
});
