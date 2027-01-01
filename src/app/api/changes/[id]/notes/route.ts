import { z } from "zod";
import { type ChangeRow, title } from "@/product/book";
import { saveNote } from "@/product/notes";
import { api } from "@/server/api";
import { today } from "@/server/zone";

export const POST = api(async ({ ws, params, body }) => {
  const { option } = await body(z.object({ option: z.string().max(40) })), row = ws.data.get<ChangeRow>("change", params.id, "That change");
  const note = saveNote(ws, row, option, ws.user.name, today(ws));
  ws.record("note.saved", `${title(row)}, note ${note.version}`);
  return { note: { id: note.id, version: note.version }, url: `/api/notes/${note.id}` };
});
