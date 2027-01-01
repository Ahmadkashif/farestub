import { afterEach, expect, test, vi } from "vitest";
import { daysOld } from "@/engine/days";
import { priced, ticket } from "./change";
import { type Person, signUp } from "./helpers";

afterEach(() => { vi.useRealTimers(); });
// It is already January 15 in Tokyo, and still January 14 in Chicago. A workspace that moves there keeps the days it saved.
const SAVED = "2027-01-15", TODAY = "2027-01-14", BEFORE = "2027-01-13";
const at = (now: string) => vi.useFakeTimers({ toFake: ["Date"], now: new Date(now) });
const move = (p: Person, zone: string) => p.ok("PUT", "/api/workspace/zone", { zone });
const answer = async (r: Response) => [r.status, r.ok ? "" : (await r.json()).error];
const AHEAD = [400, "That day is still to come."], FINE = [200, ""];
const early = (what: string) => [400, `That is before ${what} on 15 Jan 2027.`];
const body = { reissued: { ticket: "999-1" }, memo: { number: "M1", amount: 1000, why: "Fare" }, disputed: {}, won: {}, paid: { amount: 1000 } };
type Step = keyof typeof body;
async function start(issued = SAVED) {
  at("2027-01-14T20:00:00Z");
  const p = await signUp(); await move(p, "Asia/Tokyo");
  const c = await priced(p, { ticket: ticket({ issued }) }), ids = (JSON.parse(c.options) as { id: string }[]).map((o) => o.id), go = async (x: object) => answer(await p.call("PATCH", `/api/changes/${c.id}`, x));
  for (const x of [{ do: "quote", until: SAVED, ids }, { do: "chosen", id: ids[0] }]) expect(await go(x)).toEqual(FINE);
  return { p, step: (s: Step, on: string) => go({ do: s, on, ...body[s] }) };
}

test.each<[Step, Step[], string]>([
  ["reissued", [], "the ticket was issued"], ["memo", ["reissued"], "the new ticket was issued"], ["disputed", ["reissued", "memo"], "the memo came"],
  ["won", ["reissued", "memo", "disputed"], "the last step"], ["paid", ["reissued", "memo"], "the last step"],
])("after a move west, %s can be marked today", async (last, steps, what) => {
  const { p, step } = await start(); for (const s of steps) expect(await step(s, SAVED)).toEqual(FINE);
  await move(p, "America/Chicago");
  expect([await step(last, BEFORE), await step(last, SAVED), await step(last, TODAY)]).toEqual([early(what), AHEAD, FINE]);
});

test("a ticket issued two days ahead can't be replaced today, with no move at all", async () => {
  const { step } = await start("2027-01-17");
  expect(await step("reissued", SAVED)).toEqual([400, "That is before the ticket was issued on 17 Jan 2027."]);
});

test("a memo dated tomorrow is not a day below zero old", () => {
  expect([daysOld(SAVED, TODAY), daysOld(TODAY, TODAY), daysOld(BEFORE, TODAY)]).toEqual([0, 0, 1]);
});
