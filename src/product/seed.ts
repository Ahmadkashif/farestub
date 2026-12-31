import { addDays, type Day, months } from "../engine/days.ts";
import { toMinor } from "../engine/money.ts";
import { type Kind, type Tax } from "../engine/price.ts";
import type { Lang } from "../engine/quote.ts";
import { record } from "../server/audit.ts";
import { db } from "../server/db.ts";
import type { Scoped } from "../server/scoped.ts";
import { type ChangeRow, nextNumber, open, title } from "./book.ts";
import { Move } from "./input.ts";
import { make } from "./moves.ts";
import { saveNote } from "./notes.ts";
import { saveFile } from "../server/files.ts";

/** How rule texts write a day: 26AUG27. */
const gds = (d: Day) => `${d.slice(8)}${months[+d.slice(5, 7) - 1]}${d.slice(2, 4)}`;
const box = (o: { min?: string; max?: string; blackout?: string; changes: string; note?: string }) => `${o.min ? `MINIMUM STAY\n  TRAVEL FROM LAST STOPOVER MUST COMMENCE NO EARLIER THAN ${o.min}\n  AFTER DEPARTURE FROM FARE ORIGIN.\n` : "MINIMUM STAY\n  NO MINIMUM STAY REQUIREMENTS APPLY.\n"}MAXIMUM STAY
  TRAVEL FROM LAST STOPOVER MUST COMMENCE NO LATER THAN ${o.max ?? "6 MONTHS"}
  AFTER DEPARTURE FROM FARE ORIGIN.
${o.blackout ? `BLACKOUT DATES\n  TRAVEL IS NOT PERMITTED ${o.blackout}.\n` : "BLACKOUT DATES\n  NO BLACKOUT DATES APPLY.\n"}PENALTIES
  CANCELLATIONS
    ANY TIME
      TICKET IS NON-REFUNDABLE.
  CHANGES
${o.changes}${o.note ? `         NOTE -\n          ${o.note}\n` : ""}`;
const line = (when: string, what: string) => `    ${when}\n      ${what}.\n`;

type People = [Kind, number, string, string, { flown?: string; flownTaxes?: string }?][];
type NewDate = { back: number; out?: number; fares?: string[]; taxes?: string[]; covers?: "rest"; checked?: boolean };
type Story = {
  ago: number; family: string; phone: string; lang: Lang; route: string; ticket: string; currency: string; fee: string; issued: number; out: number; back: number; flown?: boolean; noShow?: boolean;
  people: People; rule: (d: (n: number) => string) => string; sign?: boolean; settle?: boolean; dates: NewDate[]; answers?: Record<string, string>; quote?: number[]; chosen?: number; note?: boolean;
  after?: { reissued: number; memo?: { ago: number; number: string; amount: string; why: string }; disputed?: number; won?: number; paid?: number }; dropped?: boolean; memo?: string;
};
/** Made-up families, fares and rules, one for each thing that happens at a ticket desk. Days move with today. */
const stories: Story[] = [
  { ago: 63, family: "Sample-Sarr", phone: "+33 1 55 50 01 21", lang: "fr", route: "Paris to Dakar", ticket: "999-5550100001", currency: "EUR", fee: "30", issued: -110, out: -61, back: -40, noShow: true,
    people: [["adult", 1, "480.00", "YR 180.00 FR 42.10"]], sign: true, dates: [{ out: -56, back: -30 }], chosen: 0, note: true,
    rule: () => box({ changes: line("ANY TIME", "CHARGE EUR 90.00 FOR REISSUE/REVALIDATION") + "    CHARGE EUR 150.00 FOR NO-SHOW.\n", note: "NO-SHOW FEE OR CHANGE FEE WHICHEVER IS HIGHER." }),
    after: { reissued: 60, memo: { ago: 25, number: "SAMPLE-ADM-0147", amount: "90.00", why: "Change fee not collected" }, disputed: 23, won: 9 }, memo: "Airline agreed that the no-show fee takes the place of the change fee." },
  { ago: 48, family: "Sample-Okafor", phone: "404-555-0118", lang: "en", route: "Atlanta to Lagos", ticket: "999-5550100002", currency: "USD", fee: "35", issued: -120, out: -46, back: -30, flown: true,
    people: [["adult", 2, "820.00", "YQ 260.00 US 44.40 NG 50.00", { flown: "410.00", flownTaxes: "YQ 130.00 US 22.20" }]], sign: true, dates: [{ back: -16, covers: "rest", fares: ["505.00"], taxes: ["YQ 130.00 US 22.20 NG 50.00"], checked: true }, { back: -20 }], chosen: 1, note: true,
    rule: () => box({ min: "7 DAYS", changes: line("BEFORE DEPARTURE", "CHARGE USD 100.00 FOR REISSUE") + line("AFTER DEPARTURE", "CHARGE USD 200.00 FOR REISSUE") }),
    after: { reissued: 44, memo: { ago: 3, number: "SAMPLE-ADM-0162", amount: "190.00", why: "New fare higher than the fare collected" } } },
  { ago: 30, family: "Sample-Khan", phone: "416-555-0134", lang: "en", route: "Toronto to Karachi", ticket: "999-5550100003", currency: "CAD", fee: "40", issued: -90, out: 12, back: 40,
    people: [["adult", 1, "910.00", "YQ 320.00 CA 25.91 SQ 34.00"]], sign: true, dates: [{ back: 54, fares: ["985.00"], checked: true }, { back: 47 }], quote: [0, 1], chosen: 0, note: true,
    rule: () => box({ changes: line("ANY TIME", "CHARGE CAD 175.00 FOR REISSUE/REVALIDATION") }), after: { reissued: 27 } },
  { ago: 12, family: "Sample-Silva", phone: "617-555-0145", lang: "pt", route: "Boston to Lisbon", ticket: "999-5550100004", currency: "USD", fee: "30", issued: -70, out: -14, back: 6, flown: true,
    people: [["adult", 1, "390.00", "YR 140.00 US 44.40", { flown: "195.00", flownTaxes: "YR 70.00 US 22.20" }]], sign: true, dates: [{ back: 13 }], dropped: true,
    rule: () => box({ changes: line("BEFORE DEPARTURE", "CHARGE USD 120.00 FOR REISSUE") + line("AFTER DEPARTURE", "CHANGES NOT PERMITTED") }), memo: "Told them on the phone. They will use the ticket as it is." },
  { ago: 5, family: "Sample-Haile", phone: "202-555-0109", lang: "en", route: "Washington to Addis Ababa", ticket: "999-5550100005", currency: "USD", fee: "35", issued: -60, out: 18, back: 46,
    people: [["adult", 1, "860.00", "YQ 310.00 US 44.40 ET 25.00"], ["child", 1, "645.00", "YQ 310.00 US 44.40 ET 25.00"]], sign: true, answers: { "child-fee": "75" }, dates: [{ back: 53 }, { back: 60, fares: ["930.00", "697.50"], checked: true }], quote: [0, 1], chosen: 1,
    rule: () => box({ min: "5 DAYS", changes: line("ANY TIME", "CHARGE USD 140.00 FOR REISSUE/REVALIDATION"), note: "CHILD DISCOUNT APPLIES." }) },
  { ago: 2, family: "Sample-Reyes", phone: "213-555-0116", lang: "tl", route: "Los Angeles to Manila", ticket: "999-5550100006", currency: "USD", fee: "35", issued: -80, out: 25, back: 52,
    people: [["adult", 2, "690.00", "YQ 280.00 US 44.40 LI 28.50"], ["infant", 1, "69.00", "US 22.20"]], sign: true, dates: [{ back: 59 }, { back: 66, fares: ["760.00", "76.00"], checked: true }, { back: 28 }], quote: [0, 1],
    rule: () => box({ min: "7 DAYS", max: "3 MONTHS", changes: line("ANY TIME", "CHARGE USD 100.00 FOR REISSUE/REVALIDATION"), note: "INFANT FREE OF CHARGE." }) },
  { ago: 1, family: "Sample-Mensah", phone: "+44 20 7946 0118", lang: "en", route: "London to Accra", ticket: "999-5550100007", currency: "GBP", fee: "25", issued: -75, out: -9, back: 5, flown: true,
    people: [["adult", 1, "420.00", "YR 210.00 GB 91.00 UB 24.10", { flown: "210.00", flownTaxes: "YR 105.00 GB 91.00 UB 24.10" }]], sign: true, dates: [{ back: 12 }, { back: 19, covers: "rest", fares: ["265.00"], taxes: ["YR 105.00"], checked: true }],
    rule: () => box({ min: "7 DAYS", changes: line("ANY TIME", "CHARGE USD 130.00 FOR REISSUE/REVALIDATION") }) },
  { ago: 0.3, family: "Sample-Rahman", phone: "718-555-0127", lang: "en", route: "New York to Dhaka", ticket: "999-5550100008", currency: "USD", fee: "35", issued: -50, out: 30, back: 58,
    people: [["adult", 1, "980.00", "YQ 340.00 US 44.40 BD 10.00"]], dates: [{ back: 72 }],
    rule: () => "DATE CHANGE: USD 120 BEFORE DEPARTURE / USD 180 AFTER DEPARTURE + FARE DIFF\nNO SHOW: USD 250\nMIN STAY: 5 DAYS\nMAX STAY: 3 MONTHS\nBOOKING CLASS MUST STAY THE SAME OR HIGHER FOR DATE CHANGE\nREFUND: NOT ALLOWED\n" },
  { ago: 0.05, family: "Sample-Bello", phone: "646-555-0101", lang: "en", route: "New York to Lagos", ticket: "999-5550100009", currency: "USD", fee: "35", issued: -45, out: 21, back: 28,
    people: [["adult", 1, "700.00", "YQ 300.00 US 44.40 NG 50.00"]], sign: true, settle: true, dates: [{ back: 42 }, { back: 45, fares: ["960.00"], checked: true }, { back: 26 }, { back: 49 }],
    rule: (d) => box({ min: "7 DAYS", max: "3 MONTHS", blackout: `${d(48)} THROUGH ${d(52)}`, changes: line("ANY TIME", "CHARGE USD 150.00 FOR REISSUE/REVALIDATION"), note: "CHARGE DIFFERENCE IN FARE PLUS CHANGE FEE IF ANY.\n          NAME CHANGES ARE NOT PERMITTED ON THIS FARE." }) },
];

/** Fills a sample workspace. Used by "try it with sample data" and by `npm run seed`. */
export async function seedSample({ id, data }: { id: string; data: Scoped }) {
  const now = Date.now(), today = new Date(now).toISOString().slice(0, 10), d = (n: number) => addDays(today, n), who = "Sample Owner";
  const say = (at: Date, name: string, ...rest: [string, string]) => { record({ workspaceId: id, userId: null, userName: name }, ...rest); db().prepare("update audit set at = ? where id = (select max(id) from audit)").run(at.toISOString()); };
  for (const s of stories) {
    const m = (t: string) => toMinor(t, s.currency)!, taxes = (t: string): Tax[] => [...t.matchAll(/([A-Z0-9]{2}) ([\d.]+)/g)].map((x) => ({ code: x[1], amount: m(x[2]) }));
    const start = now - s.ago * 86400_000, at = (ago = s.ago) => new Date(ago === s.ago ? start : now - ago * 86400_000);
    let row = data.insert<ChangeRow>("change", {
      number: nextNumber(id), family: s.family, phone: s.phone, lang: s.lang, route: s.route, ticket_number: s.ticket, agency_fee: m(s.fee), memo: s.memo ?? "", created_at: at().toISOString(),
      ticket: { currency: s.currency, issued: d(s.issued), out: d(s.out), back: d(s.back), flown: !!s.flown, noShow: !!s.noShow, groups: s.people.map(([kind, count, fare, tax, used]) => ({ kind, count, fare: m(fare), taxes: taxes(tax), ...(used ? { flownFare: m(used.flown!), flownTaxes: taxes(used.flownTaxes!) } : {}) })) },
    });
    say(at(), who, "change.added", title(row));
    const go = (move: unknown, ago = s.ago, name = who) => { const r = make(row, Move.parse(move), name, at(ago)); row = data.update<ChangeRow>("change", row.id, r.set); say(at(ago), name, `change.${r.what}`, r.subject ? `${title(row)}. ${r.subject}` : title(row)); };
    go({ do: "rule-add", text: s.rule((n) => gds(d(n))) });
    const rule = open(row).rules[0];
    if (s.settle) for (const u of rule.unread) go({ do: "settle", rule: rule.id, id: u.id, how: "none" });
    if (s.sign) go({ do: "sign", rule: rule.id });
    const ids = s.dates.map((o) => {
      const had = new Set(open(row).options.map((x) => x.id)), t = open(row).ticket;
      go({ do: "date-add", date: { out: d(o.out ?? s.out), back: d(o.back), fare: o.fares ? "other" : "same", covers: o.covers ?? "whole", groups: t.groups.map((g, i) => ({ fare: o.fares ? m(o.fares[i]) : g.fare, taxes: o.taxes ? taxes(o.taxes[i]) : g.taxes })) } });
      const made = open(row).options.find((x) => !had.has(x.id))!.id;
      if (o.checked) go({ do: "date-checked", id: made });
      return made;
    });
    for (const [key, value] of Object.entries(s.answers ?? {})) go({ do: "answer", key, value });
    if (s.quote) go({ do: "quote", until: addDays(at().toISOString().slice(0, 10), 5), ids: s.quote.map((i) => ids[i]) });
    if (s.chosen !== undefined) go({ do: "chosen", id: ids[s.chosen] });
    if (s.note) { const n = saveNote({ name: "Sample workspace", sample: true, data }, row, ids[s.chosen!], who, at().toISOString().slice(0, 10), at()); say(at(), who, "note.saved", `${title(row)}, note ${n.version}`); }
    if (s.dropped) go({ do: "dropped" });
    if (s.after) {
      const a = s.after; go({ do: "reissued", on: d(-a.reissued), ticket: `${s.ticket.slice(0, -4)}9${s.ticket.slice(-3)}` }, a.reissued);
      if (a.memo) go({ do: "memo", on: d(-a.memo.ago), number: a.memo.number, amount: m(a.memo.amount), why: a.memo.why }, a.memo.ago);
      if (a.disputed) go({ do: "disputed", on: d(-a.disputed) }, a.disputed);
      if (a.won) go({ do: "won", on: d(-a.won) }, a.won);
    }
  }
  const file = (name: string, text: string) => saveFile(id, null, { name, bytes: new TextEncoder().encode(text) });
  await file("made-up debit memo SAMPLE-ADM-0162.txt", "MADE UP FOR THE SAMPLE\n\nAGENCY DEBIT MEMO  SAMPLE-ADM-0162\nTICKET   999-5550100002\nAMOUNT   USD 190.00\nREASON   NEW FARE HIGHER THAN THE FARE COLLECTED\n");
  await file("made-up fare sheet, spring.csv", "MADE UP FOR THE SAMPLE\nRoute,Net fare,Date change,No show\nNYC-DAC,980.00,USD 120 / USD 180,USD 250\nNYC-LOS,700.00,USD 150,USD 150\n");
}
