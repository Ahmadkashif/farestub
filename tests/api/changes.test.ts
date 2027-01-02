import { expect, test } from "vitest";
import type { ChangeRow, NewDate, NoteRow, TicketRule } from "@/product/book";
import { asOf, open, priceOf } from "@/product/book";
import { letter, type NoteBody, notePdf } from "@/product/notes";
import { db } from "@/server/db";
import { day, get, move, newChange, priced, quoted, rule, same, ticket } from "./change";
import { signUp } from "./helpers";

const rules = (c: ChangeRow) => get<TicketRule[]>(c, "rules"), dates = (c: ChangeRow) => get<NewDate[]>(c, "options");
const say = async (p: Awaited<ReturnType<typeof signUp>>, id: string, body: unknown) => { const r = await p.call("PATCH", `/api/changes/${id}`, body); return [r.status, ((await r.json()) as { error?: string }).error]; };

test("from a ticket to a debit memo that was taken back", async () => {
  const p = await signUp();
  let c = await quoted(p);
  expect(get<{ offers: { total: number }[] }>(c, "quote").offers.map((o) => o.total)).toEqual([15000, 15000]);
  const [a] = dates(c);
  expect(await say(p, c.id, { do: "reissued", on: day(0) })).toEqual([409, "Mark the date the family chose first."]);
  await move(p, c.id, { do: "chosen", id: a.id });
  expect(await say(p, c.id, { do: "memo", on: day(0), number: "ADM-1", amount: 100 })).toEqual([409, expect.stringContaining("after the new ticket")]);
  expect(await say(p, c.id, { do: "reissued", on: day(1) })).toEqual([400, "That day is still to come."]);
  await move(p, c.id, { do: "reissued", on: day(0), ticket: "999-1" });
  // The note was saved by itself, and the priced part is closed now.
  const notes = () => db().prepare("select * from note where change_id = ? order by version").all(c.id) as NoteRow[];
  expect(notes().map((n) => [n.version, n.option_id])).toEqual([[1, a.id]]);
  for (const m of [{ do: "ticket", ticket: ticket() }, { do: "rule-add", text: rule }, { do: "date-add", date: same(50) }, { do: "about", change: { agency_fee: 1 } }]) expect((await say(p, c.id, m))[0]).toBe(409);
  await move(p, c.id, { do: "about", change: { memo: "Called them." } });
  await move(p, c.id, { do: "memo", on: day(0), number: "ADM-1", amount: 15000, why: "Fee missing" });
  await move(p, c.id, { do: "disputed", on: day(0) });
  c = await move(p, c.id, { do: "won", on: day(0) });
  expect(c.status).toBe("won");
  const text = letter(JSON.parse(notes()[0].body) as NoteBody, { number: "ADM-1", amount: 15000, on: day(0), why: "Fee missing" }, 1);
  expect(text).toContain("CHARGE USD 150.00 FOR REISSUE/REVALIDATION"); expect(text).toContain("Fee missing"); expect(text).toContain("Airline change fee USD 150.00");
  // Steps can be taken back one by one.
  for (const s of ["disputed", "memo", "reissued", "chosen", "quoted"]) { c = await move(p, c.id, { do: "reopen" }); expect(c.status).toBe(s); }
  c = await move(p, c.id, { do: "dropped" }); expect(c.status).toBe("dropped");
  c = await move(p, c.id, { do: "reopen" }); expect(c.status).toBe("quoted");
});

test("a memo can also be paid, with or without a dispute", async () => {
  const p = await signUp();
  for (const steps of [["memo", "paid"], ["memo", "disputed", "paid"], ["memo", "won"]]) {
    let c = await quoted(p);
    await move(p, c.id, { do: "chosen", id: dates(c)[0].id }); await move(p, c.id, { do: "reissued", on: day(0) });
    for (const s of steps) c = await move(p, c.id, { do: s, on: day(0), number: "ADM-2", amount: 5000 });
    expect(c.status).toBe(steps.at(-1));
  }
});

test("nothing is quoted before every sentence is settled and the rule is signed", async () => {
  const p = await signUp(), { change } = await p.ok<{ change: ChangeRow }>("POST", "/api/changes", newChange());
  let c = await move(p, change.id, { do: "rule-add", text: `${rule}    NAME CHANGES ARE NOT PERMITTED ON THIS FARE.\n` });
  const r = rules(c)[0];
  c = await move(p, c.id, { do: "date-add", date: same(40) });
  const quote = { do: "quote", until: day(3), ids: [dates(c)[0].id] };
  expect(r.unread).toHaveLength(1);
  expect((await say(p, c.id, quote))[0]).toBe(409);
  expect(await say(p, c.id, { do: "sign", rule: r.id })).toEqual([409, "Settle the last sentence first."]);
  await move(p, c.id, { do: "settle", rule: r.id, id: r.unread[0].id, how: "none" });
  expect((await say(p, c.id, quote))[0]).toBe(409);
  c = await move(p, c.id, { do: "sign", rule: r.id });
  expect(rules(c)[0]).toMatchObject({ by: p.email.split("@")[0], unread: [{ settled: { how: "none" } }] });
  expect((await move(p, c.id, quote)).status).toBe("quoted");
  // Changing what was read takes the signature away.
  c = await move(p, c.id, { do: "condition-set", rule: r.id, id: r.conditions.find((x) => x.kind === "change")!.id, say: { kind: "change", when: "any", allowed: true, fees: [{ amount: 20000, currency: "USD" }], per: "unsaid" } });
  expect(rules(c)[0].by).toBe("");
  expect(rules(c)[0].conditions.find((x) => x.kind === "change")).toMatchObject({ by: p.email.split("@")[0], quote: expect.stringContaining("USD 150.00") });
  await move(p, c.id, { do: "sign", rule: r.id });
  c = await move(p, c.id, { do: "condition-remove", rule: r.id, id: r.conditions.find((x) => x.kind === "min")!.id });
  expect(rules(c)[0].unread.at(-1)).toMatchObject({ about: "min", settled: { how: "none" } });
  c = await move(p, c.id, { do: "condition-set", rule: r.id, say: { kind: "noshow", when: "any", allowed: true, fees: [] } });
  c = await move(p, c.id, { do: "settle", rule: r.id, id: r.unread[0].id, how: "undo" });
  expect(rules(c)[0]).toMatchObject({ by: "", conditions: [{ kind: "change" }, { kind: "noshow" }] });
});

test("weekdays in one month: the whole sentence waits for a person, and no price is final before that", async () => {
  const p = await signUp(), { change } = await p.ok<{ change: ChangeRow }>("POST", "/api/changes", newChange()), words = "INBOUND - TRAVEL IS NOT PERMITTED ON FRIDAYS AND SUNDAYS IN DECEMBER";
  let c = await move(p, change.id, { do: "rule-add", text: `DAY/TIME\n  ${words}.\n${rule}` });
  const r = rules(c)[0];
  expect(r.conditions.filter((x) => x.kind === "days")).toEqual([]);
  expect(r.unread).toMatchObject([{ quote: words, about: "days" }]);
  c = await move(p, c.id, { do: "date-add", date: same(40) });
  const at = open(c), final = () => priceOf(open(c), open(c).options[0]).firm, quote = { do: "quote", until: day(3), ids: [dates(c)[0].id] };
  expect([at.options.length, final(), (await say(p, c.id, quote))[0]]).toEqual([1, false, 409]);
  expect(await say(p, c.id, { do: "sign", rule: r.id })).toEqual([409, "Settle the last sentence first."]);
  await move(p, c.id, { do: "settle", rule: r.id, id: r.unread[0].id, how: "none" });
  c = await move(p, c.id, { do: "sign", rule: r.id });
  expect(final()).toBe(true);
  expect((await move(p, c.id, quote)).status).toBe("quoted");
});

test("dates that are not allowed, or still have a question, can't be quoted", async () => {
  const p = await signUp();
  let c = await priced(p);
  c = await move(p, c.id, { do: "date-add", date: same(25) });
  const early = dates(c)[0];
  expect(await say(p, c.id, { do: "quote", until: day(3), ids: [early.id] })).toEqual([409, expect.stringContaining("Too early")]);
  c = await move(p, c.id, { do: "date-add", date: { ...same(50), fare: "other", groups: [{ fare: 60000, taxes: [{ code: "YQ", amount: 30000 }] }] } });
  const other = dates(c).at(-1)!;
  expect(await say(p, c.id, { do: "quote", until: day(3), ids: [other.id] })).toEqual([409, expect.stringContaining("question")]);
  c = await move(p, c.id, { do: "date-checked", id: other.id });
  expect(await say(p, c.id, { do: "answer", key: "lower", value: "maybe" })).toEqual([400, "Pick one of the answers."]);
  expect(await say(p, c.id, { do: "answer", key: "made-up", value: "yes" })).toEqual([409, expect.any(String)]);
  c = await move(p, c.id, { do: "answer", key: "lower", value: "refund" });
  c = await move(p, c.id, { do: "quote", until: day(3), ids: dates(c).filter((o) => o.id !== early.id).map((o) => o.id) });
  expect(get<{ offers: { total: number }[]; not: unknown[] }>(c, "quote")).toMatchObject({ offers: [{ total: 15000 }, { total: 15000 }, { total: 5000 }], not: [{ back: day(25) }] });
  // A new price on the other date means its fare has to be checked again.
  c = await move(p, c.id, { do: "date-set", id: other.id, date: { ...same(50), fare: "other", groups: [{ fare: 80000, taxes: [{ code: "YQ", amount: 30000 }] }] } });
  expect(dates(c).at(-1)!.checkedBy).toBeUndefined();
  c = await move(p, c.id, { do: "date-rule", id: other.id, text: rule });
  expect(priceOf(open(c), dates(c).at(-1)!)).toMatchObject({ state: "ok", total: 25000, firm: false });
  // The page names that rule by its own id, a program may use the date.
  const own = dates(c).at(-1)!.rule!; c = await move(p, c.id, { do: "condition-set", rule: own.id, id: own.conditions[0].id, say: own.conditions[0], quote: "" });
  c = await move(p, c.id, { do: "sign", rule: own.id }); expect(priceOf(open(c), dates(c).at(-1)!).firm).toBe(true);
  c = await move(p, c.id, { do: "sign", rule: other.id });
  expect(priceOf(open(c), dates(c).at(-1)!).firm).toBe(true);
  c = await move(p, c.id, { do: "answer", key: "tax-YQ", value: "back" }); c = await move(p, c.id, { do: "answer", key: "tax-YQ", value: "" });
  c = await move(p, c.id, { do: "date-remove", id: other.id }); expect(dates(c)).toHaveLength(3);
});

test("an exchange rate and a child's share are checked as numbers", async () => {
  const p = await signUp();
  const c = await priced(p, { ticket: ticket({ currency: "GBP" }) });
  for (const v of ["0", "-1", "abc", "1,540"]) expect((await say(p, c.id, { do: "answer", key: "rate-USD", value: v }))[0]).toBe(400);
  const done = await move(p, c.id, { do: "answer", key: "rate-USD", value: "0.8" });
  expect(priceOf(open(done), dates(done)[0])).toMatchObject({ state: "ok", total: 12000 });
  const { change } = await p.ok<{ change: ChangeRow }>("POST", "/api/changes", newChange({ ticket: ticket({ groups: [{ kind: "adult", count: 1, fare: 70000, taxes: [] }, { kind: "infant", count: 1, fare: 7000, taxes: [] }] }) }));
  await move(p, change.id, { do: "rule-add", text: rule }); await move(p, change.id, { do: "date-add", date: { ...same(40), groups: [{ fare: 0, taxes: [] }, { fare: 0, taxes: [] }] } });
  for (const v of ["101", "1.5", "x"]) expect((await say(p, change.id, { do: "answer", key: "infant-fee", value: v }))[0]).toBe(400);
  const half = await move(p, change.id, { do: "answer", key: "infant-fee", value: "50" });
  expect(priceOf(open(half), dates(half)[0]).total).toBe(22500);
});

test("bad tickets and texts are refused with a sentence", async () => {
  const p = await signUp(), post = async (x: Record<string, unknown>) => { const r = await p.post("/api/changes", newChange({ ticket: ticket(x) })); return [r.status, ((await r.json()) as { error: string }).error]; };
  expect(await post({ back: day(1) })).toEqual([400, "ticket.back: The return is before the way out"]);
  expect(await post({ issued: day(30) })).toEqual([400, "ticket.issued: The ticket was issued after the first flight"]);
  expect(await post({ out: "2027-02-30" })).toEqual([400, expect.stringContaining("Give a real date")]);
  expect(await post({ currency: "XYZ" })).toEqual([400, expect.stringContaining("don't know that currency")]);
  expect(await post({ flown: true })).toEqual([400, expect.stringContaining("Enter what that part was worth")]);
  const { change } = await p.ok<{ change: ChangeRow }>("POST", "/api/changes", newChange());
  expect((await say(p, change.id, { do: "rule-add", text: "... --- ..." }))[0]).toBe(400);
  expect(await say(p, change.id, { do: "date-add", date: { ...same(40), back: null } })).toEqual([400, expect.stringContaining("round trip")]);
  expect(await say(p, change.id, { do: "date-add", date: { ...same(40), groups: [] } })).toEqual([400, expect.stringContaining("each kind of passenger")]);
});

test("a saved note keeps its words, and a correction makes a new version", async () => {
  const p = await signUp();
  let c = await priced(p, { family: "José Sample" });
  const save = () => p.ok<{ note: { id: string; version: number } }>("POST", `/api/changes/${c.id}/notes`, { option: dates(c)[0].id });
  const one = await save();
  c = await move(p, c.id, { do: "about", change: { agency_fee: 3500 } });
  const two = await save(), body = (id: string) => JSON.parse((db().prepare("select body from note where id = ?").get(id) as { body: string }).body) as NoteBody;
  expect([one.note.version, body(one.note.id).total, two.note.version, body(two.note.id).total]).toEqual([1, 15000, 2, 18500]);
  const pdf = Buffer.from(await notePdf(body(two.note.id), 2));
  expect(pdf.subarray(0, 5).toString()).toBe("%PDF-");
  await p.ok("DELETE", `/api/changes/${c.id}`);
  expect(db().prepare("select count(*) n from note where change_id = ?").get(c.id)).toEqual({ n: 0 });
});

test("a finished change keeps its price after the date has passed", async () => {
  const p = await signUp(), c = await quoted(p), [a] = dates(c);
  await move(p, c.id, { do: "chosen", id: a.id });
  const done = await move(p, c.id, { do: "reissued", on: day(0) });
  // A year later.
  const later = { ...open(done), row: { ...done, chosen_on: "2020-01-01" } };
  expect(asOf(later)).toBe("2020-01-01");
  expect(priceOf(open(done), a, asOf(open(done))).total).toBe(15000);
  expect(priceOf(open(done), a, day(400)).state).toBe("stop");
});
test("every kind of condition can be saved, and the change still opens", async () => {
  const p = await signUp(), says = [
    { kind: "travel", until: "2027-12-31" }, { kind: "travel", from: "2027-01-01" }, { kind: "days", days: [1, 2], way: "back" }, { kind: "min", stay: [{ n: 0, unit: "weekday", from: "departure" }] }, { kind: "max", stay: { n: 2, unit: "month", from: "departure" } },
    { kind: "season", ranges: [{ from: "08-01", to: "08-25" }], way: "both" }, { kind: "blackout", ranges: [{ from: "2027-12-15", to: "2028-01-05" }], way: "out" }, { kind: "advance", days: 14 }, { kind: "validity", months: 12 }, { kind: "child", who: "infant", free: true },
    { kind: "reprice", when: "any", fares: "today" }, { kind: "difference" }, { kind: "each" }, { kind: "waiver" }, { kind: "none", of: "min" }, { kind: "highest" }, { kind: "lower", result: "lost" }, { kind: "noshow-with", how: "add" }, { kind: "noshow", when: "any", allowed: true, fees: [] }, { kind: "change", when: "before", allowed: false, fees: [], per: "unsaid" }];
  let c = (await p.ok<{ change: ChangeRow }>("POST", "/api/changes", newChange())).change; c = await move(p, c.id, { do: "rule-add", text: rule, way: "both" });
  for (const say of says) { const r = open(c).rules[0]; c = await move(p, c.id, { do: "condition-set", rule: r.id, say, quote: "" }); const now = open(c).rules[0].conditions; expect(now, say.kind).toHaveLength(r.conditions.length + 1); expect(now.at(-1)).toMatchObject(say); }
});
