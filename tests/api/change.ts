import { addDays } from "@/engine/days";
import type { ChangeRow } from "@/product/book";
import type { Person } from "./helpers";

/** A workspace that a test makes has no time zone yet, so its day is the one in New York. */
export const day = (n: number) => addDays(new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(new Date()), n);
export const rule = `MINIMUM STAY
  TRAVEL FROM LAST STOPOVER MUST COMMENCE NO EARLIER THAN 7
  DAYS AFTER DEPARTURE FROM FARE ORIGIN.
PENALTIES
  CHANGES
    ANY TIME
      CHARGE USD 150.00 FOR REISSUE/REVALIDATION.
`;
export const ticket = (x: Record<string, unknown> = {}) => ({ currency: "USD", issued: day(-40), out: day(20), back: day(27), flown: false, noShow: false, groups: [{ kind: "adult", count: 1, fare: 70000, taxes: [{ code: "YQ", amount: 30000 }] }], ...x });
export const newChange = (x: Record<string, unknown> = {}) => ({ family: "Sample", route: "New York to Lagos", ticket: ticket(), ...x });
export const same = (n: number) => ({ out: day(20), back: day(n), fare: "same", groups: [{ fare: 0, taxes: [{ code: "YQ", amount: 30000 }] }] });
export const get = <T,>(row: ChangeRow, k: "rules" | "options" | "ticket" | "answers" | "after" | "quote") => JSON.parse(row[k]!) as T;
export const move = async (p: Person, id: string, body: unknown) => (await p.ok<{ change: ChangeRow }>("PATCH", `/api/changes/${id}`, body)).change;
/** A change with a confirmed rule and two dates that can be sold. */
export async function priced(p: Person, x: Record<string, unknown> = {}): Promise<ChangeRow> {
  const { change } = await p.ok<{ change: ChangeRow }>("POST", "/api/changes", newChange(x));
  const [r] = get<{ id: string }[]>(await move(p, change.id, { do: "rule-add", text: rule }), "rules");
  await move(p, change.id, { do: "sign", rule: r.id });
  await move(p, change.id, { do: "date-add", date: same(40) });
  return move(p, change.id, { do: "date-add", date: same(45) });
}
export async function quoted(p: Person, x: Record<string, unknown> = {}): Promise<ChangeRow> {
  const c = await priced(p, x);
  return move(p, c.id, { do: "quote", until: day(3), ids: get<{ id: string }[]>(c, "options").map((o) => o.id) });
}
