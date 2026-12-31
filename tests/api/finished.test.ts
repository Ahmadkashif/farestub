import { expect, test } from "vitest";
import { askOwner } from "@/product/finished";
import { db } from "@/server/db";
import { day, get, move, quoted } from "./change";
import { join, type Person, signUp } from "./helpers";

const lines = (p: Person, action: string) => db().prepare("select user_name from audit where workspace_id = ? and action = ?").all(p.ws, action) as { user_name: string }[];
async function refused(p: Person, url: string) { const res = await p.call("DELETE", url); expect(res.status).toBe(403); expect((await res.json()).error).toMatch(/Only an owner can [a-z ]+\. Ask person\d+\.$/); }
const chosen = async (p: Person) => { const c = await quoted(p); return move(p, c.id, { do: "chosen", id: get<{ id: string }[]>(c, "options")[0].id }); };

test("a member can delete a change before the new ticket is issued, also one that was put away", async () => {
  const o = await signUp(), m = await join(o), a = await chosen(m), b = await quoted(m);
  await move(m, b.id, { do: "dropped" });
  for (const c of [a, b]) await m.ok("DELETE", `/api/changes/${c.id}`);
  expect(lines(o, "change.deleted")).toHaveLength(2);
});

test("only an owner can delete a change after the new ticket is issued, also after a step back", async () => {
  const o = await signUp(), m = await join(o), c = await chosen(m), url = `/api/changes/${c.id}`;
  await move(m, c.id, { do: "reissued", on: day(0), ticket: "" });
  await refused(m, url);
  expect((await move(m, c.id, { do: "reopen" })).status).toBe("chosen");
  expect(lines(o, "change.reopened")[0].user_name).toBe(m.email.split("@")[0]);
  await refused(m, url);
  expect(db().prepare("select count(*) n from note where workspace_id = ?").get(o.ws)).toEqual({ n: 1 });
  await o.ok("DELETE", url);
  expect(lines(o, "change.deleted")).toHaveLength(1);
});

test("the refusal names every owner", async () => {
  const o = await signUp(), two = await join(o, "owner"); await join(o);
  expect(askOwner({ id: o.ws })).toBe(`Only an owner can delete it. Ask ${o.email.split("@")[0]} or ${two.email.split("@")[0]}.`);
});
