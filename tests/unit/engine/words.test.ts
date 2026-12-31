import { describe, expect, test } from "vitest";
import { htmlLang, type Lang, langs, longDay, message, type Quote, words } from "@/engine/quote";
import { safe, sheet } from "@/engine/sheet";
import { readTaxes, readTicket, taxText } from "@/engine/ticket";
import { demoMonth } from "@/product/demo";
import { peek } from "@/product/peek";
import { pdfText } from "./pdf-text";

describe("a pasted ticket", () => {
  const e = `TKT-999-5550100123   DOI-01MAY26\nSAMPLE/ADA MRS\n1 ZZ 101 05AUG26 JFKLOS OPEN\n2 ZZ 102 12AUG26 LOSJFK OPEN\nFARE USD 700.00\nTAX 300.00YQ 44.40US 50.00NG\nTOTAL USD 1094.40`;
  test("the made-up example", () => expect(readTicket(e)).toMatchObject({ currency: "USD", fare: 70000, issued: "2026-05-01", out: "2026-08-05", back: "2026-08-12", from: "JFK", to: "LOS", number: "999-5550100123", flown: false, taxes: [{ code: "YQ", amount: 30000 }, { code: "US", amount: 4440 }, { code: "NG", amount: 5000 }] }));
  test("the way out is used", () => expect(readTicket(e.replace("JFKLOS OPEN", "JFKLOS FLOWN")).flown).toBe(true));
  test("the fare that was paid wins over the filed one", () => expect(readTicket("FARE NGN 900000\nEQUIV FARE PAID GBP 420.00")).toMatchObject({ currency: "GBP", fare: 42000 }));
  test("one way", () => expect(readTicket(e.replace(/^2 .*\n/m, "")).back).toBeUndefined());
  test("nothing useful", () => expect(readTicket("hello")).toMatchObject({ taxes: [], flown: false }));
});
describe("taxes as typed", () => {
  test("code first or amount first", () => { for (const t of ["YQ 300 US 44.40", "yq300.00, us44.40", "300.00YQ 44.40US"]) expect(readTaxes(t, "USD"), t).toEqual([{ code: "YQ", amount: 30000 }, { code: "US", amount: 4440 }]); });
  test("none", () => expect(readTaxes(" ", "USD")).toEqual([]));
  test("three decimals and none", () => { expect(readTaxes("YQ 12.345", "KWD")).toEqual([{ code: "YQ", amount: 12345 }]); expect(readTaxes("YQ 12000", "JPY")).toEqual([{ code: "YQ", amount: 12000 }]); });
  test("anything else is refused", () => { for (const t of ["YQ", "300", "YQ 300 hello"]) expect(readTaxes(t, "USD"), t).toBeNull(); });
  test("written back and read again", () => { const x = [{ code: "YQ", amount: 30000 }, { code: "US", amount: 4440 }]; expect(readTaxes(taxText(x, "USD"), "USD")).toEqual(x); });
});
describe("the message in five languages", () => {
  const q: Quote = { currency: "EUR", people: 2, route: "Paris to Dakar", offers: [{ id: "a", out: "2027-08-05", back: "2027-08-26", total: 18500, credit: 0 }, { id: "b", out: "2027-08-05", back: null, total: 0, credit: 2500 }], not: [{ out: "2027-08-05", back: "2027-08-30" }], until: "2027-07-04", by: "Ada", at: "", lang: "en" };
  const day: Record<Lang, string> = { en: "Thursday 26 August 2027", es: "jueves, 26 de agosto de 2027", fr: "jeudi 26 août 2027", pt: "quinta-feira, 26 de agosto de 2027", tl: "Huwebes, Agosto 26, 2027" };
  for (const l of Object.keys(langs) as Lang[]) test(langs[l], () => {
    const m = message(q, "Example Travel", "https://example.com/s/x", l);
    expect(longDay("2027-08-26", l).replace(", 26 August", " 26 August")).toBe(day[l]);
    for (const w of ["Example Travel", words.title[l], longDay("2027-08-26", l), `EUR 185.00 ${words.all[l]}`, `${words.credit[l]} EUR 25.00`, longDay("2027-08-30", l), longDay("2027-07-04", l), words.seat[l], "https://example.com/s/x"]) expect(m).toContain(w);
    expect(message(q, "Example Travel", null, l)).not.toContain(words.choose[l]);
    expect(htmlLang[l]).toBeTruthy();
  });
  test("no word is missing or left in English", () => { for (const [k, w] of Object.entries(words)) for (const l of ["es", "fr", "pt", "tl"] as const) { expect(w[l], `${k} ${l}`).toBeTruthy(); expect(w[l], `${k} ${l}`).not.toBe(w.en); } });
});
describe("the words on a PDF", () => {
  test("currency signs and names from many places", async () => {
    const s = await sheet("Test", "en-US", "Test"); s.text("FEE €150 OR £120. Núñez, Đặng, Ọlá, Łukasz, Ɔkyere “quoted” – ok");
    expect(pdfText(await s.save()).replace(/\s+/g, " ")).toContain('FEE €150 OR £120. Núñez, Dang, Olá, Lukasz, Okyere "quoted" - ok');
  });
  test("letters it cannot draw are marked", () => expect(safe("用 a")).toBe("? a"));
});
describe("the home page", () => {
  const { days, blanks } = demoMonth(), on = (n: number) => days[n - 1];
  test("the calendar", () => {
    expect([days.length, blanks]).toEqual([31, 0]);
    expect([on(4).tone, on(5).tone, on(12).tone]).toEqual(["past", "out", "ticket"]);
    for (let n = 6; n < 12; n++) expect(on(n)).toMatchObject({ tone: "stop", why: expect.stringContaining("Too early") });
    expect(on(26)).toMatchObject({ tone: "go", total: "USD 185.00" }); expect(on(21)).toMatchObject({ tone: "go", total: "USD 445.00" });
    for (const n of [28, 29, 30, 31]) expect(on(n)).toMatchObject({ tone: "stop", why: expect.stringContaining("blackout") });
  });
  test("the reader", () => {
    const r = peek("PENALTIES\n  CHANGES\n    ANY TIME\n      CHARGE EUR 90.00 FOR REISSUE.\n         NOTE -\n          CHANGES TO A PROMOTIONAL CLASS ARE NOT ALLOWED.\n");
    expect(r.said).toContainEqual({ name: "Change fee", text: "EUR 90.00 at any time" }); expect(r.unread).toHaveLength(1);
  });
});
