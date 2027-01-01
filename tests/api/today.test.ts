import { afterEach, expect, test, vi } from "vitest";
import { addDays } from "@/engine/days";
import { asOf, type ChangeRow, open, turn, waiting } from "@/product/book";
import { counters } from "@/product/limits";
import type { NoteBody } from "@/product/notes";
import { db } from "@/server/db";
import { setZone } from "@/server/zone";
import { get, newChange, priced } from "./change";
import { Browser, signUp } from "./helpers";

afterEach(() => { vi.useRealTimers(); });
const read = (id: string) => db().prepare("select * from change where id = ?").get(id) as ChangeRow;

// In the first two the day in UTC is one ahead, and in the last one it is one behind.
test.each([["America/New_York", "2027-01-15T01:00:00Z", "2027-01-14"], ["America/Los_Angeles", "2027-01-15T01:00:00Z", "2027-01-14"], ["Asia/Tokyo", "2027-01-14T20:00:00Z", "2027-01-15"]])("%s: a quote ends and a ticket is issued by the day there", async (zone, moment, day) => {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date(moment) });
  const p = await signUp(); await p.ok("PUT", "/api/workspace/zone", { zone });
  const c = await priced(p), ids = get<{ id: string }[]>(c, "options").map((o) => o.id), ask = async (until: string) => (await p.call("PATCH", `/api/changes/${c.id}`, { do: "quote", until, ids })).status;
  expect([await ask(addDays(day, -1)), await ask(day)]).toEqual([400, 200]);
  expect([waiting(open(read(c.id))), turn(open(read(c.id)))]).toEqual(["Waiting for the family", "them"]);

  // The family can pick until the last day is over where the agency is, and not after it.
  const { link } = await p.ok("POST", "/api/shares", { kind: "change", id: c.id, do: "make" }), path = `/api/shared/${link.url.split("/s/")[1]}`, pick = async () => (await new Browser().post(path, { do: "choose", id: ids[0] })).status;
  vi.setSystemTime(new Date(Date.parse(moment) + 86400_000)); expect([waiting(open(read(c.id))), await pick()]).toEqual(["Quote has ended. Send a new one", 409]);
  vi.setSystemTime(new Date(moment)); expect(await pick()).toBe(200);

  const note = await p.ok("POST", `/api/changes/${c.id}/notes`, { option: ids[0] }), body = () => JSON.parse((db().prepare("select body from note where id = ?").get(note.note.id) as { body: string }).body) as NoteBody;
  expect([body().madeOn, body().rules[0].signedOn]).toEqual([day, day]);
  const issue = async (on: string) => (await p.call("PATCH", `/api/changes/${c.id}`, { do: "reissued", on, ticket: "999-1" })).status;
  expect([await issue(addDays(day, 1)), await issue(day)]).toEqual([400, 200]);

  // A new zone moves no day that is saved, and not the day a finished change is priced on.
  await p.ok("PUT", "/api/workspace/zone", { zone: day === "2027-01-15" ? "Pacific/Honolulu" : "Pacific/Auckland" });
  expect([asOf(open(read(c.id))), body().madeOn, get<{ reissued: { on: string } }>(read(c.id), "after").reissued.on]).toEqual([day, day, day]);
});

test("the changes of a month are counted by the month there", async () => {
  const p = await signUp(), made = async (at: string) => { const { change } = await p.ok<{ change: ChangeRow }>("POST", "/api/changes", newChange()); db().prepare("update change set created_at = ? where id = ?").run(at, change.id); };
  // In New York the first is still January 31, and the second is February 1.
  await made("2027-02-01T03:00:00.000Z"); await made("2027-02-01T12:00:00.000Z");
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2027-02-10T12:00:00Z") }); expect(counters.changes(p.ws)).toBe(1);
  setZone({ id: p.ws }, "UTC"); expect(counters.changes(p.ws)).toBe(2);
});
