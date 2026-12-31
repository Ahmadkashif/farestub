import { expect, test } from "vitest";
import { db } from "@/server/db";
import type { NoteRow } from "@/product/book";
import { newChange } from "./change";
import { Browser } from "./helpers";

test("the sample has a change at every step, with notes and history", async () => {
  const s = new Browser();
  await s.ok("POST", "/api/sample");
  const { changes } = await s.ok<{ changes: { family: string; status: string; waiting: string }[] }>("GET", "/api/changes");
  expect(changes.map((c) => [c.family.slice(7), c.status, c.waiting])).toEqual([
    ["Bello", "open", "Ready to send"], ["Rahman", "open", "1 sentence to settle"], ["Mensah", "open", "A question to answer"], ["Reyes", "quoted", "Waiting for the family"],
    ["Haile", "chosen", "Family chose a date. Issue the new ticket"], ["Silva", "dropped", "Not changed"], ["Khan", "reissued", "New ticket issued"], ["Okafor", "memo", "Answer the debit memo"], ["Sarr", "won", "Debit memo taken back"],
  ]);
  const notes = db().prepare("select * from note").all() as NoteRow[];
  expect(notes).toHaveLength(3);
  for (const n of notes) { const r = await s.get(`/api/notes/${n.id}`); expect([r.status, r.headers.get("content-type")]).toEqual([200, "application/pdf"]); }
  expect(() => db().prepare("update note set body = '{}'").run()).toThrow("A saved note cannot be changed");
  // There is still room for the visitor's own change.
  expect((await s.post("/api/changes", newChange())).status).toBe(200);
});
