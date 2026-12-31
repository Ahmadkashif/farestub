import type { NoteRow } from "@/product/book";
import { type NoteBody, notePdf } from "@/product/notes";
import { api, download } from "@/server/api";

/** The PDF, made from the saved words each time. There is no way to change or remove a note here. */
export const GET = api(async ({ ws, params }) => {
  const n = ws.data.get<NoteRow>("note", params.id, "That note");
  return download(Buffer.from(await notePdf(JSON.parse(n.body) as NoteBody, n.version)), `change-${n.change_number}-note-${n.version}.pdf`, "application/pdf", { inline: true });
});
