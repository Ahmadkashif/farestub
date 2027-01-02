import { readFileSync } from "node:fs";
import { expect, type Page, test } from "@playwright/test";
import { addDays, months } from "../../src/engine/days";
import { pdfText } from "../unit/engine/pdf-text";
import { checkPage as check, lastMail, linkIn, newEmail, openMenu, password, signIn, signUp } from "./helpers";

/** Next.js swaps the title element while a page refreshes, so wait for the title to be back. */
const checkPage = async (page: Page) => { await expect(page).toHaveTitle(/Farestub/); await check(page); };
/** The day where the browser is, because the workspace takes its zone from there. */
const today = new Intl.DateTimeFormat("en-CA").format(new Date()), day = (n: number) => addDays(today, n);
const gds = (d: string) => `${d.slice(8)}${months[+d.slice(5, 7) - 1].toUpperCase()}${d.slice(2, 4)}`;
const system = `MINIMUM STAY
  TRAVEL FROM LAST STOPOVER MUST COMMENCE NO EARLIER THAN 7 DAYS
  AFTER DEPARTURE FROM FARE ORIGIN.
MAXIMUM STAY
  TRAVEL FROM LAST STOPOVER MUST COMMENCE NO LATER THAN 3 MONTHS
  AFTER DEPARTURE FROM FARE ORIGIN.
PENALTIES
  CHANGES
    BEFORE DEPARTURE
      CHARGE USD 150.00 FOR REISSUE/REVALIDATION.
    AFTER DEPARTURE
      CHARGE USD 200.00 FOR REISSUE/REVALIDATION.
         NOTE -
          CHANGES TO A PROMOTIONAL CLASS ARE NOT ALLOWED.
`;
type T = { family?: string; lang?: string; currency?: string; fare?: string; tax?: string; fee?: string; flown?: string; noShow?: boolean; oneWay?: boolean; out?: number; back?: number; more?: [string, string, string][] };
async function start(page: Page, t: T = {}) {
  await page.goto("/app/new");
  await page.getByLabel("Family name").fill(t.family ?? "Núñez");
  await page.getByLabel("Route").fill("New York to Lagos");
  await page.getByLabel("Language for the family").selectOption(t.lang ?? "English");
  await page.getByLabel("Your service fee, each").fill(t.fee ?? "0");
  await page.getByLabel("Issued on").fill(day(-40));
  await page.getByLabel("Way out", { exact: true }).fill(day(t.out ?? 20));
  if (!t.oneWay) await page.getByLabel("Return", { exact: true }).fill(day(t.back ?? 28));
  await page.getByLabel("Currency of the ticket").selectOption(t.currency ?? "USD");
  if (t.flown) await page.getByLabel("Has any of it been flown?").selectOption("Yes, the way out");
  if (t.noShow) await page.getByLabel(/Did they miss the flight/).selectOption("Yes, it is a no-show");
  const line = (n: number) => page.locator(".paxes").nth(n);
  await line(0).getByLabel("Base fare, each").fill(t.fare ?? "700"); await line(0).getByLabel("Taxes, each").fill(t.tax ?? "YQ 300");
  if (t.flown) await line(0).getByLabel("What the flown part was worth, each").fill(t.flown);
  for (const [i, [who, count, fare]] of (t.more ?? []).entries()) {
    await page.getByRole("button", { name: "Add children or other passengers" }).click();
    await line(i + 1).getByLabel("Who").selectOption(who); await line(i + 1).getByLabel("How many").fill(count); await line(i + 1).getByLabel("Base fare, each").fill(fare);
  }
  await page.getByRole("button", { name: "Save the ticket" }).click();
  await page.waitForURL(/\/app\/c\/.+/);
}
async function readRule(page: Page, text: string, covers?: string) {
  const area = page.getByLabel("Fare rule text"), n = await page.locator(".rulecard").count();
  if (!(await area.isVisible())) await page.getByText("Another fare on the same ticket?").click();
  await area.fill(text);
  if (covers) await page.getByLabel("Which flights does this fare cover?").selectOption(covers);
  await page.getByRole("button", { name: "Read the rule" }).click();
  await expect(page.locator(".rulecard")).toHaveCount(n + 1);
}
const confirm = async (page: Page) => { const b = page.getByRole("button", { name: /^I read it\. Confirm as/ }).first(); await b.click(); await expect(page.locator(".signed").first()).toBeVisible(); };
const coupons = (page: Page) => page.locator(".coupon");
async function addDate(page: Page, n: number, o: { fare?: string; tax?: string; rest?: boolean; out?: number; oneWay?: boolean } = {}) {
  const open = page.getByRole("button", { name: "Add a date" }), had = await coupons(page).count();
  if (await open.isVisible()) await open.click();
  const f = page.locator("form", { has: page.getByRole("button", { name: "Price this date" }) });
  if (o.oneWay) await f.getByLabel("New way out").fill(day(n)); else await f.getByLabel("New return").fill(day(n));
  if (o.fare) await f.getByLabel("Is the same fare still for sale that day?").selectOption("No, another fare");
  if (o.rest) await f.getByLabel("What does the new fare cover?").selectOption("Only the part not flown yet");
  if (o.fare) await f.getByLabel(/^New base fare, each/).first().fill(o.fare);
  if (o.tax !== undefined) await f.getByLabel(/^Taxes that day, each/).first().fill(o.tax);
  await f.getByRole("button", { name: "Price this date" }).click();
  await expect(coupons(page)).toHaveCount(had + 1);
}
const verdict = (page: Page, n: number) => coupons(page).nth(n).getByRole("heading", { level: 3 }).first();
async function fetched(page: Page, link: string | RegExp) {
  const got = page.waitForEvent("download");
  await page.getByRole("link", { name: link }).first().click();
  const d = await got;
  return { name: d.suggestedFilename(), bytes: readFileSync(await d.path()) };
}
const noteText = async (page: Page, name: string | RegExp) => { const res = await page.request.get((await page.getByRole("link", { name }).first().getAttribute("href"))!); expect(res.status()).toBe(200); return pdfText(await res.body()).replace(/\s+/g, " "); };
const add = (page: Page, sign: string) => page.getByRole("button", { name: sign });

test("from sign-up to an answered debit memo, then invite, reset, export and delete", async ({ page, browser }) => {
  test.setTimeout(180_000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  const email = await signUp(page);
  await checkPage(page);

  // Paste the ticket, check it, save it.
  await page.goto("/app/new");
  await page.getByLabel("Ticket text").fill(`TKT-999-5550100123   DOI-${gds(day(-40))}\nSAMPLE/ADA MRS\n1 ZZ 101 ${gds(day(20))} JFKLOS OPEN\n2 ZZ 102 ${gds(day(28))} LOSJFK OPEN\nFARE USD 700.00\nTAX 300.00YQ 44.40US 50.00NG\nTOTAL USD 1094.40`);
  await page.getByRole("button", { name: "Read the ticket" }).click();
  await expect(page.getByText("We read: fare, 3 taxes, issue date, way out, return, ticket number.")).toBeVisible();
  await expect(page.getByLabel("Base fare, each")).toHaveValue("700.00");
  await page.getByLabel("Language for the family").selectOption("Español");
  await page.getByLabel("Your service fee, each").fill("35");
  await page.getByRole("button", { name: "Save the ticket" }).click();
  await page.waitForURL(/\/app\/c\/.+/);
  const change = page.url();

  // The rule: one sentence to settle, then a name under it.
  await readRule(page, system);
  await expect(page.locator(".unread")).toContainText("CHANGES TO A PROMOTIONAL CLASS ARE NOT ALLOWED");
  await expect(page.getByRole("button", { name: /^I read it/ })).toHaveCount(0);
  await checkPage(page);
  await page.getByRole("button", { name: "Doesn't change this ticket" }).click();
  await confirm(page);

  // Too early, the same fare, and a dearer fare that someone checked.
  await addDate(page, 25);
  await expect(verdict(page, 0)).toHaveText("Not allowed");
  await expect(coupons(page).nth(0).locator("mark")).toContainText("NO EARLIER THAN 7 DAYS");
  await addDate(page, 42);
  await expect(verdict(page, 1)).toHaveText("USD 185.00");
  await addDate(page, 45, { fare: "960" });
  await page.getByRole("button", { name: /^I checked it myself/ }).click();
  await expect(verdict(page, 2)).toHaveText("USD 445.00");
  await coupons(page).nth(2).getByText("How we got there").click();
  await expect(coupons(page).nth(2).locator("table")).toContainText("USD 260.00");
  await checkPage(page);

  // The quote, its message and the family's phone.
  await page.getByRole("button", { name: "Make the quote" }).click();
  const msg = page.getByLabel(/^Message to paste/);
  await expect(msg).toHaveValue(/Nuevas fechas para su boleto[\s\S]*USD 185\.00/);
  for (const [name, w] of [["English", "New dates for your ticket"], ["Français", "Nouvelles dates"], ["Português", "Novas datas"], ["Tagalog", "Mga bagong petsa"]]) { await page.getByLabel("Language of the message").selectOption(name); await expect(msg).toHaveValue(new RegExp(w)); }
  await page.getByRole("button", { name: "Add a link to the message" }).click();
  await expect(msg).toHaveValue(/\/s\//);
  const link = /https?:\/\/\S+\/s\/\S+/.exec(await msg.inputValue())![0], other = await browser.newContext(), theirs = await other.newPage();
  await theirs.goto(link);
  await expect(theirs.getByRole("heading", { level: 1 })).toHaveText("Nuevas fechas para su boleto");
  for (const [name, title, pick] of [["English", "New dates for your ticket", "Choose this date"], ["Français", "Nouvelles dates pour votre billet", "Choisir cette date"], ["Português", "Novas datas para a sua passagem", "Escolher esta data"], ["Tagalog", "Mga bagong petsa para sa ticket ninyo", "Piliin ang petsang ito"], ["Español", "Nuevas fechas para su boleto", "Elegir esta fecha"]]) {
    await theirs.getByRole("button", { name, exact: true }).click();
    await expect(theirs.getByRole("heading", { level: 1 })).toHaveText(title);
    await expect(theirs.getByRole("button", { name: new RegExp(pick) })).toHaveCount(2);
  }
  for (const secret of ["REISSUE", "700.00", "service fee", "35.00"]) expect(await theirs.locator("body").innerText()).not.toContain(secret);
  await checkPage(theirs);
  await theirs.getByRole("button", { name: "Ninguna de estas. Llámenme, por favor" }).click();
  await expect(theirs.getByText("La agencia sabe que quiere una llamada.")).toBeVisible();
  await page.reload();
  await expect(page.getByText("They looked at the dates and asked for a call.")).toBeVisible();
  await theirs.getByRole("button", { name: /Elegir esta fecha/ }).first().click();
  await expect(theirs.getByText("Eligió esta fecha")).toBeVisible();

  // The new ticket, which saves the note.
  await page.reload();
  await page.getByLabel("New ticket number").fill("999-5550100999");
  await checkPage(page);
  await page.getByRole("button", { name: "The new ticket is out" }).click();
  await expect(page.getByRole("heading", { name: "After the change" })).toBeVisible();
  const note = await noteText(page, /^Version 1/);
  for (const w of ["Total to collect: USD 185.00", "CHARGE USD 150.00 FOR REISSUE/REVALIDATION", "Read and confirmed by Owner", "CHANGES TO A PROMOTIONAL CLASS ARE NOT ALLOWED", "Not allowed", "999-5550100123", "Corner Shop"]) expect(note).toContain(w);
  await theirs.reload();
  await expect(theirs.getByText("La agencia ya está haciendo su nuevo boleto.")).toBeVisible();
  await expect(theirs.getByRole("button", { name: /Elegir esta fecha/ })).toHaveCount(0);

  // The debit memo, the answer, and the end of it.
  await page.getByRole("button", { name: "A debit memo came" }).click();
  await page.getByLabel("Memo number").fill("TEST-1"); await page.getByLabel("Amount in USD").fill("90"); await page.getByLabel("The airline's reason, in its words").fill("Change fee not collected");
  await page.getByRole("button", { name: "Save the debit memo" }).click();
  await expect(page.getByLabel("Your answer to the airline")).toHaveValue(/Debit memo TEST-1[\s\S]*CHARGE USD 150\.00 FOR REISSUE\/REVALIDATION[\s\S]*USD 185\.00/);
  await checkPage(page);
  await page.goto("/app/memos");
  await expect(page.getByRole("heading", { name: "Open: USD 90.00" })).toBeVisible();
  await checkPage(page);
  await page.goto(change);
  await page.getByRole("button", { name: "Save", exact: true }).last().click();
  await expect(page.getByText(/^Answered on/)).toBeVisible();
  await page.getByLabel("What happened?").selectOption("The airline took it back");
  await page.getByRole("button", { name: "Save", exact: true }).last().click();
  await expect(page.getByText(/^Taken back by the airline/)).toBeVisible();
  await page.goto("/app/notes");
  await expect(page.locator("tbody tr")).toHaveCount(1);
  await checkPage(page);

  await openMenu(page);
  await page.getByRole("link", { name: "Files" }).click();
  await page.waitForURL("**/app/files");
  await page.getByLabel("File").setInputFiles({ name: "memo.txt", mimeType: "text/plain", buffer: Buffer.from("made-up memo\n") });
  await page.getByRole("button", { name: "Upload" }).click();
  expect((await fetched(page, "memo.txt")).name).toBe("memo.txt");
  await checkPage(page);

  // Invite a colleague, who joins from the link in the message.
  const guest = newEmail("guest");
  await openMenu(page);
  await page.getByRole("link", { name: "Agency", exact: true }).click();
  await page.getByLabel("Email of the person to invite").fill(guest);
  await page.getByRole("button", { name: "Invite", exact: true }).click();
  await expect(page.getByText(guest)).toBeVisible();
  await theirs.goto(linkIn(lastMail(guest)));
  await expect(theirs.getByRole("heading", { name: "Join Corner Shop" })).toBeVisible();
  await theirs.getByLabel("Your name").fill("Guest");
  await theirs.getByLabel("Password").fill(password);
  await theirs.getByRole("button", { name: "Create account and join" }).click();
  await expect(theirs.locator(".stubs li")).toHaveCount(1);
  await theirs.goto("/app/settings");
  await expect(theirs.getByText("An owner can change it.")).toBeVisible(); await expect(theirs.getByRole("combobox", { name: "Time zone" })).toHaveCount(0);
  await expect(theirs.getByRole("button", { name: "Delete workspace" })).toHaveCount(0);
  await other.close();

  // Forget the password, reset it from the message, and find the work still there.
  await openMenu(page);
  await page.getByRole("button", { name: "Sign out" }).click();
  await page.waitForURL("**/");
  await page.goto("/forgot");
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Send me a link" }).click();
  await expect(page.getByText("a link is on its way")).toBeVisible();
  await page.goto(linkIn(lastMail(email)));
  await page.getByLabel("New password").fill("a brand new password");
  await page.getByRole("button", { name: "Save new password" }).click();
  await page.waitForURL("**/sign-in?reset=1");
  await signIn(page, email, "a brand new password");
  await expect(page.locator(".stubs li")).toContainText("Debit memo taken back");
  await page.goto("/app/history");
  await checkPage(page);
  await page.goto("/app/settings");
  // The zone came from the browser when the workspace was made.
  const zone = page.getByRole("combobox", { name: "Time zone" }); await expect(zone).toHaveValue(await page.evaluate(() => Intl.DateTimeFormat().resolvedOptions().timeZone));
  await zone.selectOption("America/Los_Angeles"); await page.getByRole("button", { name: "Save time zone" }).click(); await expect(page.getByText("Saved.")).toBeVisible();
  await page.reload(); await expect(zone).toHaveValue("America/Los_Angeles");
  expect((await fetched(page, "Download everything")).name).toMatch(/\.zip$/);
  await page.getByRole("button", { name: "Delete workspace" }).click();
  await page.getByRole("button", { name: "Yes, delete workspace" }).click();
  await page.waitForURL("**/welcome");
  expect((await page.goto(link))!.status()).toBe(404);
  // The browser reports that last 404 itself.
  expect(errors.filter((e) => !/404/.test(e))).toEqual([]);
});

const any = (fee: string, more = "") => `PENALTIES\n  CHANGES\n    ANY TIME\n      CHARGE ${fee} FOR REISSUE.\n${more}`;
test("ordinary tickets of every sort", async ({ page }) => {
  test.setTimeout(180_000);
  await signUp(page);
  // The way out is flown and only the rest is priced again. 350 was left, 435 now, and the fee after departure.
  await start(page, { flown: "350", out: -5, back: 10, tax: "" });
  await readRule(page, system.replace(/ {9}NOTE[\s\S]*$/, "")); await confirm(page);
  await addDate(page, 30, { fare: "435", rest: true }); await page.getByRole("button", { name: /^I checked it myself/ }).click();
  await expect(verdict(page, 0)).toHaveText("USD 285.00");

  // A no-show on a consolidator's sheet that doesn't say how the fees go together.
  await start(page, { noShow: true });
  await readRule(page, "DATE CHANGE: USD 120\nNO SHOW: USD 250\n"); await confirm(page);
  await addDate(page, 40);
  await expect(verdict(page, 0)).toHaveText("Not priced yet");
  await checkPage(page);
  await page.getByRole("button", { name: /higher/i }).click();
  await expect(verdict(page, 0)).toHaveText("USD 250.00");
  await page.getByText("Your answers").click(); await page.getByRole("button", { name: "Ask again" }).click();
  await page.getByRole("button", { name: "Both are charged" }).click();
  await expect(verdict(page, 0)).toHaveText("USD 370.00");

  // Two adults, a child and an infant.
  await start(page, { more: [["Child", "1", "525"], ["Infant", "1", "70"]] });
  await page.goto(page.url());
  await readRule(page, any("USD 150.00", "         NOTE -\n          INFANT FREE OF CHARGE.\n")); await confirm(page);
  await addDate(page, 40);
  await expect(verdict(page, 0)).toHaveText("USD 300.00");

  // A fee in another currency.
  await start(page, { currency: "GBP" });
  await readRule(page, any("USD 150.00")); await confirm(page); await addDate(page, 40);
  await page.getByLabel("GBP for one USD").fill("0.8"); await page.getByRole("button", { name: "Save the answer" }).click();
  await expect(verdict(page, 0)).toHaveText("GBP 120.00");

  // Yen have no cents and dinars have three decimals.
  for (const [currency, fee, fare, says] of [["JPY", "JPY 20000", "90000", "JPY 20,000"], ["KWD", "KWD 25.500", "210.125", "KWD 25.500"]]) {
    await start(page, { currency, fare, tax: "" });
    await readRule(page, any(fee)); await confirm(page); await addDate(page, 40);
    await expect(verdict(page, 0)).toHaveText(says);
  }

  // Two fares on one ticket, the return has the dearer fee.
  await start(page);
  await readRule(page, any("USD 150.00"), "Only the way out"); await confirm(page);
  await readRule(page, any("USD 220.00"), "Only the return");
  await page.getByRole("button", { name: /^I read it/ }).click(); await expect(page.locator(".signed")).toHaveCount(2);
  await addDate(page, 40);
  await expect(verdict(page, 0)).toHaveText("USD 220.00");

  // One way, with a tax that went down and that the airline gives back.
  await start(page, { oneWay: true, tax: "YQ 300 NG 50" });
  await readRule(page, any("USD 150.00")); await confirm(page);
  await addDate(page, 40, { oneWay: true, tax: "YQ 300 NG 30" });
  await expect(verdict(page, 0)).toHaveText("USD 150.00");
  await page.getByText("How we got there").click(); await page.getByRole("button", { name: "The airline gives this back" }).click();
  await expect(verdict(page, 0)).toHaveText("USD 130.00");

  // A lower fare, answered each way.
  await start(page, { tax: "" });
  await readRule(page, any("USD 150.00")); await confirm(page);
  await addDate(page, 40, { fare: "600" }); await page.getByRole("button", { name: /^I checked it myself/ }).click();
  await page.getByRole("button", { name: "It is lost" }).click(); await expect(verdict(page, 0)).toHaveText("USD 150.00");
  await page.getByText("Your answers").click(); await page.getByRole("button", { name: "Ask again" }).click();
  await page.getByRole("button", { name: "It counts toward the fees" }).click(); await expect(verdict(page, 0)).toHaveText("USD 50.00");
});

test("the new fare has its own rule, dates are corrected, and a phone call settles it", async ({ page }) => {
  await signUp(page);
  await start(page, { tax: "" });
  await readRule(page, any("USD 100.00")); await confirm(page);
  await addDate(page, 40, { fare: "800" });
  await page.getByRole("button", { name: "Paste that fare's rule" }).click();
  await page.getByLabel("Rule of the new fare").fill("MAXIMUM STAY\n  TRAVEL FROM LAST STOPOVER MUST COMMENCE NO LATER THAN 15 DAYS AFTER DEPARTURE FROM FARE ORIGIN.\n");
  await page.locator(".coupon").getByRole("button", { name: "Read the rule" }).click();
  await expect(verdict(page, 0)).toHaveText("Not allowed");
  await page.getByRole("button", { name: "Change this date" }).click();
  await page.locator(".coupon").getByLabel("New return").fill(day(34)); await page.getByRole("button", { name: "Save the date" }).click();
  await expect(verdict(page, 0)).toHaveText("USD 200.00");
  await page.locator(".coupon").getByRole("button", { name: /^I read it/ }).click();
  await expect(page.locator(".coupon.go")).toHaveCount(1);
  await page.getByRole("button", { name: "Save a note of this price" }).click();
  await expect(page.getByRole("link", { name: /^Version 1/ })).toBeVisible();
  await checkPage(page);
  await page.getByRole("button", { name: "They chose this" }).click();
  await expect(page.getByRole("heading", { name: /^They want/ })).toBeVisible();
  await page.getByRole("button", { name: "Go one step back" }).click();
  await page.getByRole("button", { name: "They chose this" }).click();
  await page.getByRole("button", { name: "The new ticket is out" }).click();
  await page.getByRole("button", { name: "A debit memo came" }).click();
  await page.getByLabel("Memo number").fill("TEST-2"); await page.getByLabel("Amount in USD").fill("40"); await page.getByLabel("The airline's reason, in its words").fill("Wrong fare");
  await page.getByRole("button", { name: "Save the debit memo" }).click();
  await page.getByLabel("What happened?").selectOption("We paid it"); await page.getByLabel("Paid, in USD").fill("40");
  await page.getByRole("button", { name: "Save", exact: true }).last().click();
  await expect(page.getByText(/^Paid USD 40\.00/)).toBeVisible();

  // Another family keeps its dates, comes back, and is then deleted.
  await start(page, { family: "Keeps" });
  await page.getByRole("button", { name: "They keep the old dates" }).click();
  await expect(page.locator(".now")).toContainText("Not changed");
  await page.getByRole("button", { name: "Go one step back" }).click();
  await page.getByText("Correct the ticket or the details").click();
  await page.locator(".ticket").getByLabel("Family name").fill("Kept"); await page.locator(".ticket").getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Kept");
  await page.goto("/app"); await page.locator(".stubs a", { hasText: "Kept" }).click(); await page.waitForURL(/\/app\/c\/.+/);
  await page.getByText("Correct the ticket or the details").click();
  await page.getByRole("button", { name: "Delete this change" }).click(); await page.getByRole("button", { name: /^Yes, delete/ }).click();
  await page.waitForURL("**/app"); await expect(page.locator(".stubs li")).toHaveCount(1);
});

// Each kind of condition is written by hand once.
const kinds: [string, (f: ReturnType<Page["locator"]>) => Promise<unknown>, string][] = [
  ["Change fee", async (f) => { await f.getByLabel("Fee", { exact: true }).fill("USD 75"); await f.getByLabel("When").selectOption("Before the first flight"); await f.getByLabel("Charged").selectOption("For each direction changed"); }, "USD 75.00 before the first flight, for each direction"],
  ["No-show fee", (f) => f.getByLabel("Fee", { exact: true }).fill("USD 250"), "USD 250.00"],
  ["No-show fee and change fee together", (f) => f.getByLabel("How do they go together?").selectOption("The higher of the two"), "The higher of the two"],
  ["Only the highest fee when two fares change", async () => {}, "Only the highest fee is charged"],
  ["A lower new fare", (f) => f.getByLabel("What happens to the rest?").selectOption("It is lost"), "The rest is lost"],
  ["Minimum stay", (f) => f.getByLabel("Counted in").selectOption("first Sunday"), "the first Sunday after departure"],
  ["Maximum stay", async (f) => { await f.getByLabel("Counted in").selectOption("months"); await f.getByLabel("How many").fill("2"); }, "2 months after departure"],
  ["Season", (f) => f.getByLabel("Dates, one range on each line").fill("1 Aug to 25 Aug"), "1 Aug to 25 Aug on both flights"],
  ["Blackout dates", (f) => f.getByLabel("Dates, one range on each line").fill("15 Dec 2027 to 5 Jan 2028"), "No travel 15 Dec 2027 to 5 Jan 2028"],
  ["Days of the week", async (f) => { await f.getByLabel("Monday").check(); await f.getByLabel("Tuesday").check(); await f.getByLabel("For").selectOption("The return"); }, "Monday, Tuesday on the return"],
  ["Travel dates", (f) => f.getByLabel("Travel until").fill("2027-12-31"), "until 31 Dec 2027"],
  ["Buy ahead", (f) => f.getByLabel("Days before the flight").fill("14"), "14 days before the flight"],
  ["Life of the ticket", (f) => f.getByLabel("Months").fill("12"), "12 months"],
  ["Children and infants", (f) => f.getByLabel("Who").selectOption("Infants"), "Pay no change fee"],
  ["Which fares to use", (f) => f.getByLabel("Fares").selectOption("Today's fares"), "Today's fares"],
  ["Passenger pays the fare difference", async () => {}, "The passenger pays it"],
  ["Fee for every change", async () => {}, "The fee is charged each time"],
];
test("every kind of condition can be written by hand and corrected, and an unread sentence is settled", async ({ page }) => {
  test.setTimeout(150_000);
  // In the sample, because ten accounts in ten minutes is the most one address may make.
  await page.goto("/"); await page.getByRole("button", { name: "Try it with sample data" }).click(); await page.waitForURL("**/app"); await start(page);
  await readRule(page, any("USD 100.00")); await page.getByRole("button", { name: /^Take out Change fee/ }).click();
  await expect(page.locator(".conditions > li")).toHaveCount(0);
  await add(page, "Add a condition we missed").click();
  const choices = await page.getByLabel("What does it say?").locator("option").allInnerTexts();
  expect(choices.filter((c) => !kinds.some(([k]) => k === c)).length, choices.join(", ")).toBe(2);
  await page.locator(".rulecard").getByRole("button", { name: "Close without saving" }).click();
  const last = choices.filter((c) => !kinds.some(([k]) => k === c)), all = [...kinds, ...last.map((k): (typeof kinds)[number] => [k, async (f) => { const of = f.getByLabel("No limit on"); if (await of.count()) await of.selectOption("Blackout dates"); }, /limit/i.test(k) ? "No limit" : "The fee is waived with a certificate"])];
  for (const [i, [kind, fill, says]] of all.entries()) {
    await add(page, "Add a condition we missed").click();
    const f = page.locator(".condition-form"); await f.getByLabel("What does it say?").selectOption(kind); await fill(f);
    if (i % 6 === 0) await checkPage(page);
    await f.getByRole("button", { name: "Add this condition" }).click();
    await expect(page.locator(".conditions > li"), kind).toHaveCount(i + 1);
    await expect(page.locator(".conditions > li p", { hasText: says }).first(), kind).toBeVisible();
  }
  await page.getByRole("button", { name: /^Correct No-show, USD 250/ }).click();
  await page.locator(".condition-form").getByLabel("Fee", { exact: true }).fill("USD 260"); await page.getByRole("button", { name: "Save the correction" }).click();
  await expect(page.getByText("USD 260.00", { exact: true }).first()).toBeVisible();
  // Weekdays together with a month or dates come back as one sentence.
  await start(page);
  const a = "INBOUND - TRAVEL IS NOT PERMITTED ON FRIDAYS AND SUNDAYS IN DECEMBER", b = "TRAVEL IS NOT PERMITTED ON FRIDAYS FROM 01DEC27 THROUGH 31DEC27";
  await readRule(page, `DAY/TIME\n  ${a}.\nBLACKOUT DATES\n  ${b}.\nPENALTIES\n  CHANGES\n    ANY TIME\n      CHARGE USD 150.00 FOR REISSUE.\n`);
  await expect(page.getByRole("heading", { name: "We could not read these sentences. You decide." })).toBeVisible();
  await expect(page.locator(".unread mark")).toHaveText([a, b]);
  for (const name of ["Days of the week", "Blackout"]) await expect(page.locator(".rulecard").getByRole("heading", { name, exact: true })).toHaveCount(0);
  await addDate(page, 40);
  await expect(page.getByText("Not final. Confirm the fare rule first.")).toBeVisible();
  await checkPage(page);
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/back-${page.viewportSize()!.width}.png`, fullPage: true });
  await page.getByRole("button", { name: "Doesn't change this ticket" }).first().click();
  await expect(page.getByRole("heading", { name: "We could not read this sentence. You decide." })).toBeVisible();
  await page.getByRole("button", { name: "Doesn't change this ticket" }).click();
  await confirm(page);
  await expect(page.getByText("Not final. Confirm the fare rule first.")).toHaveCount(0);
});

test("try the sample without an account", async ({ page }) => {
  test.setTimeout(150_000);
  await page.goto("/");
  await page.getByRole("button", { name: "Try it with sample data" }).click();
  await page.waitForURL("**/app");
  await expect(page.getByText("This is a sample agency")).toBeVisible();
  const all = await page.locator(".stubs a").evaluateAll((a) => a.map((x) => x.getAttribute("href")!));
  expect(all).toHaveLength(9);
  for (const path of ["/app", ...all, "/app/new", "/app/memos", "/app/notes", "/app/files", "/app/history", "/app/settings"]) { await page.goto(path); await checkPage(page); }
  await page.goto("/app"); await page.getByLabel("Find a change").fill("Khan"); await page.getByRole("button", { name: "Find", exact: true }).click(); await expect(page.locator(".stubs li")).toHaveCount(1);
  await page.goto("/app/files"); await expect(page.locator(".plainlist li")).toHaveCount(2);
  await page.goto("/app/notes"); expect(await noteText(page, "Version 1")).toContain("SAMPLE");
  await page.goto("/app/new"); await page.getByRole("button", { name: "Use a made-up ticket" }).click(); await page.getByRole("button", { name: "Save the ticket" }).click(); await page.waitForURL(/\/app\/c\/.+/);
});

test("the calendar on the home page prices each day, and the pasted rule is read", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("link", { name: "Price a change free" }).first()).toBeInViewport({ ratio: 1 });
  const total = page.locator(".stubside .total"), on = (n: number) => page.getByRole("button", { name: new RegExp(`day ${n} August`) });
  await expect(total).toHaveText("USD 185.00");
  for (const [n, says, words] of [[21, "USD 445.00", "CHARGE USD 150.00"], [9, "Not allowed", "NO EARLIER THAN 7 DAYS"], [30, "Not allowed", "28AUG27 THROUGH 31AUG27"], [12, "On the ticket", ""], [5, "The way out", ""], [17, "USD 185.00", "CHARGE USD 150.00"]] as [number, string, string][]) {
    await on(n).click(); await expect(total).toHaveText(says);
    if (words) await expect(page.locator(".ruleslip mark")).toContainText(words); else await expect(page.locator(".ruleslip mark")).toHaveCount(0);
  }
  await on(18).focus(); await page.keyboard.press("Enter"); await expect(total).toHaveText("USD 185.00");
  // Drag from one day to another.
  const a = (await on(18).boundingBox())!, b = (await on(21).boundingBox())!;
  await page.mouse.move(a.x + 9, a.y + 9); await page.mouse.down(); await page.mouse.move(b.x + 9, b.y + 9, { steps: 6 }); await page.mouse.up();
  await expect(page.locator(".stubside .day")).toHaveText("Saturday 21 August");
  const sent: string[] = []; page.on("request", (r) => { if (r.method() !== "GET") sent.push(r.url()); });
  await page.getByLabel("Fare rule text").fill(any("EUR 90.00"));
  await expect(page.locator(".readout")).toContainText("EUR 90.00 at any time");
  await page.getByLabel("Fare rule text").fill("hello"); await expect(page.locator(".readout")).toContainText("One sentence for you to decide"); await page.getByLabel("Fare rule text").fill(""); await expect(page.getByText("No rule found in this text yet.")).toBeVisible();
  expect(sent).toEqual([]);
  await checkPage(page);
});

test("the menu takes one row", async ({ page }) => {
  for (const path of ["/", "/app"]) {
    await page.goto("/");
    if (path === "/app") { await page.getByRole("button", { name: "Try it with sample data" }).click(); await page.waitForURL("**/app"); }
    expect((await page.locator("header").first().boundingBox())!.height).toBeLessThan(80);
    await openMenu(page);
    await checkPage(page);
  }
});

test("wrong password says so", async ({ page }) => {
  await page.goto("/sign-in");
  await page.getByLabel("Email").fill("nobody@example.com");
  await page.getByLabel("Password").fill("not the password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Invalid email or password" })).toBeVisible();
});

test("a visitor can send a message", async ({ page }) => {
  await page.goto("/contact");
  await page.getByLabel(/name/i).first().fill("Visitor");
  await page.getByLabel(/email/i).first().fill("visitor@example.com");
  await page.locator("textarea").fill("Will you add Amharic?");
  await page.locator("form button[type=submit]").click();
  await expect(page.getByRole("status")).not.toHaveText("");
});

test("every page is accessible and fits the screen, and its links work", async ({ page, request }) => {
  test.setTimeout(150_000);
  const links = new Set<string>();
  for (const path of ["/", "/how-it-works", "/pricing", "/method", "/help", "/contact", "/privacy", "/terms", "/sign-up", "/sign-in", "/forgot", "/reset", "/no-such-page"]) {
    await page.goto(path); await checkPage(page);
    expect(await page.locator("body").textContent(), path).not.toMatch(/gambl|lotter|poker|casino/i);
    for (const h of await page.locator("a[href^='/']").evaluateAll((a) => a.map((x) => x.getAttribute("href")!))) links.add(h.split("#")[0]);
  }
  for (const l of [...links, "/sitemap.xml", "/robots.txt", "/share.png"].filter(Boolean)) expect((await request.get(l)).status(), l).toBeLessThan(400);
  await signUp(page);
  for (const path of ["/app", "/app/new", "/app/memos", "/app/notes", "/app/files", "/app/history", "/app/settings", "/app/account"]) { await page.goto(path); await checkPage(page); }
});
