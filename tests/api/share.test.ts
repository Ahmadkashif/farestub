import { expect, test } from "vitest";
import { db } from "@/server/db";
import type { ChangeRow } from "@/product/book";
import { openShare } from "@/server/share";
import { newChange, quoted } from "./change";
import { Browser, type Person, signUp } from "./helpers";

const tokenIn = (url: string) => url.split("/s/")[1];
async function shared() {
  const p = await signUp();
  const change = await quoted(p);
  const ask = (what: string, extra = {}) => p.ok("POST", "/api/shares", { kind: "change", id: change.id, do: what, ...extra });
  const token = tokenIn((await ask("make")).link.url);
  return { p, change, ask, token };
}
const answer = (token: string, move: unknown = { do: "lang", lang: "es" }, b = new Browser()) => b.post(`/api/shared/${token}`, move);
const title = (token: string) => openShare<ChangeRow>(token, "change", "10.9.9.9").row.family;

test("a family sees its own dates, picks one, and can touch nothing else", async () => {
  const { p, change, token } = await shared(), row = () => openShare<ChangeRow>(token, "change", "10.9.9.9").row;
  await p.ok("POST", "/api/changes", newChange({ family: "Private" }));
  expect(token).toMatch(/^[\w-]{22}$/);
  const [first, second] = (JSON.parse(row().quote!) as { offers: { id: string }[] }).offers;
  expect((await answer(token, { do: "choose", id: "nothing" })).status).toBe(400);
  expect((await answer(token, { do: "choose", id: first.id })).status).toBe(200);
  expect(row()).toMatchObject({ status: "chosen", chosen: first.id });
  // They may change their mind until the agency starts on the ticket.
  expect((await answer(token, { do: "choose", id: second.id })).status).toBe(200);
  expect((await answer(token, { do: "call" })).status).toBe(200);
  expect(row()).toMatchObject({ status: "chosen", chosen: "call" });
  for (const move of [{ do: "sign", rule: "x" }, { do: "about", change: { family: "stolen" } }, { status: "won" }]) expect((await answer(token, move)).status).toBe(400);
  expect((await answer(token, { do: "lang", lang: "pt" })).status).toBe(200);
  expect(row()).toMatchObject({ lang: "pt", family: "Sample" });
  expect(db().prepare("select user_name, subject from audit where workspace_id = ? and action = 'family.chose' order by id").get(p.ws)).toEqual({ user_name: "The family (by link)", subject: expect.stringContaining("Change 1, Sample") });
  db().prepare("update change set status = 'reissued' where id = ?").run(change.id);
  expect((await answer(token, { do: "choose", id: first.id })).status).toBe(409);
});

test("a price that no longer holds can't be chosen", async () => {
  const { p, change, token } = await shared(), offers = (JSON.parse(openShare<ChangeRow>(token, "change", "10.9.9.9").row.quote!) as { offers: { id: string }[] }).offers;
  await p.ok("PATCH", `/api/changes/${change.id}`, { do: "about", change: { agency_fee: 9900 } });
  expect((await answer(token, { do: "choose", id: offers[0].id })).status).toBe(409);
});

test("a member can see the same link again, though the database can't show it", async () => {
  const { ask, token } = await shared();
  expect(tokenIn((await ask("make")).link.url)).toBe(token);
  for (const t of ["share", "audit", "outbox"]) expect(JSON.stringify(db().prepare(`select * from ${t}`).all())).not.toContain(token);
});

test("switching off, renewing and ending all kill the old address", async () => {
  const { ask, token } = await shared();
  const second = tokenIn((await ask("renew")).link.url);
  expect(second).not.toBe(token);
  expect([(await answer(token)).status, (await answer(second)).status]).toEqual([404, 200]);
  expect((await ask("stop")).link).toBeNull();
  expect((await answer(second)).status).toBe(404);
  const third = tokenIn((await ask("make")).link.url);
  expect([token, second]).not.toContain(third);
  db().prepare("update share set expires_at = '2020-01-01'").run();
  expect((await answer(third)).status).toBe(404);
  expect(() => title(third)).toThrow("does not work any more");
});

test("extending keeps the address", async () => {
  const { ask, token } = await shared();
  const { link } = await ask("extend", { days: 400 });
  expect(tokenIn(link.url)).toBe(token);
  expect(new Date(link.expiresAt).getTime()).toBeGreaterThan(Date.now() + 399 * 86400_000);
});

test("a link stops when its record or workspace is deleted", async () => {
  const { p, change, token } = await shared();
  await p.ok("DELETE", `/api/changes/${change.id}`);
  expect((await answer(token)).status).toBe(404);
  const other = await shared();
  await other.p.ok("POST", "/api/auth/organization/delete", { organizationId: other.p.ws });
  expect((await answer(other.token)).status).toBe(404);
});

test("nobody can make, stop or see a link to another workspace's record", async () => {
  const { change, token } = await shared();
  const b: Person = await signUp();
  for (const what of ["make", "renew", "extend", "stop"]) expect([what, (await b.post("/api/shares", { kind: "change", id: change.id, do: what })).status]).toEqual([what, 404]);
  expect((await answer(token)).status).toBe(200);
});

test("only listed tables can be shared, and a link opens only its own kind", async () => {
  const { p, token } = await shared();
  for (const kind of ["file", "user", "audit"]) expect((await p.post("/api/shares", { kind, id: "x", do: "make" })).status).toBe(400);
  expect(() => openShare(token, "file", "10.9.9.8")).toThrow("does not work any more");
});

test("after the secret changes, old links work until a member asks for the link again", async () => {
  const { ask, token } = await shared();
  process.env.AUTH_SECRET = "another secret that is long enough to use";
  try {
    expect(title(token)).toBe("Sample");
    const now = tokenIn((await ask("make")).link.url);
    expect(now).not.toBe(token);
    expect(title(now)).toBe("Sample");
    expect(() => title(token)).toThrow();
  } finally { delete process.env.AUTH_SECRET; }
});

test("answers are limited by link, guesses by address, and other sites can't answer", async () => {
  const { token } = await shared();
  const evil = new Browser();
  evil.origin = "https://evil.example.com";
  expect((await answer(token, undefined, evil)).status).toBe(403);
  const byLink: number[] = [];
  for (let i = 0; i < 31; i++) byLink.push((await answer(token)).status);
  expect([byLink[0], byLink.at(-1)]).toEqual([200, 429]);
  const one = new Browser();
  const guesses: number[] = [];
  for (let i = 0; i < 121; i++) guesses.push((await answer("A".repeat(22), undefined, one)).status);
  expect([guesses[0], guesses.at(-1)]).toEqual([404, 429]);
});
