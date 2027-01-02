# Status

Farestub, first version. Checked January 2, 2027. Port 5237.

## Tests
- Unit and API: 144 passed, 19 files.
- Browser: 20 passed, 10 journeys on laptop and phone.
- `npm audit`: 0 known problems.

## Acceptance criteria
| # | Criterion (full text in `docs/PRODUCT.md`) | State | Proof |
|---|---|---|---|
| 1 | Sign-up to a sent quote and a saved note without help | Met | `tests/e2e/journey.spec.ts`, laptop and 360 px |
| 2 | Both styles of rule text, with the exact words | Met | `tests/unit/engine/read.test.ts`, browser test with both |
| 3 | No sentence about these subjects is dropped in silence | Met for the texts we have | `read.test.ts`, `whole-sentence.test.ts`, and the count of sentences handed back on the method page |
| 4 | Measured on real texts beside the simple way, one kept unread | Met | `npm run eval:real`, `README.md`. First try 10 of 11 facts, 47 of 47 after fixes |
| 5 | 40 tickets worked by hand | Met | `npm run eval`: 40 of 40. The quick sum gets 11 |
| 6 | A date that breaks a rule is stopped, with the words | Met | `tests/unit/engine/price.test.ts`, browser test |
| 7 | Flown part, no-show, children, several fares, lower fare, other currency | Met | `price.test.ts`, browser test "ordinary tickets of every sort" |
| 8 | Money exact in every currency offered | Met | `price.test.ts` for all of them. Browser test with yen and dinars |
| 9 | Five languages, and a choice from a link | Met | `tests/unit/engine/words.test.ts`, `tests/api/share.test.ts`, browser test in each language |
| 10 | A saved note can't be changed | Met | `tests/api/changes.test.ts` |
| 11 | Isolation for every address with an id | Met | `tests/api/isolation.test.ts` |
| 12 | axe WCAG 2.1 AA at 360 and 1280 px, no outside key | Met | Browser tests visit every page. All tests run without keys |

The 40 changes and the program have the same author. They show that the sum follows the rules as we read them, not that we read them right.

## Check before launch
- **A working ticketing agent** compares ten rules from their own system with what Farestub reads. This is the most useful check, because we had only nine real texts.
- **Spanish, French, Portuguese and Tagalog.** We wrote them. A native speaker must read each in `src/engine/quote.ts`.

## Changed on January 2, 2027
A sentence about weekdays, seasons, blackouts or travel dates now counts as read only when every condition in it was used. Before, "not permitted on Fridays in December" was read as no Fridays all year. Now the whole sentence comes back with "We could not read this sentence. You decide.", and no quote goes out until someone settles it. "MON-THU" without spaces is read as Monday to Thursday. "On 24DEC27 and 31DEC27" is two single days, not a period. Travel that is not permitted is never read as the allowed period. The figures on real texts and on the 40 tickets did not change.

## Known limits
- A rule pasted before this change keeps its old reading until it is pasted again.
- "Write down what it says" has no way to enter weekdays within a period, such as Fridays in December. The agent settles such a sentence by hand.

## Not proven
- We didn't try it beside a reservation system. The agent brings the fare, the taxes and the seats.
- A pasted ticket is read in the common layouts. One we haven't seen may leave fields empty, and the agent fills them in.
- Tax refunds and airline waivers are asked about, never looked up.
- No airline has seen an answer to a debit memo written here.
- Stripe: the tests use a stand-in. No real payment was made.
- Mail: messages go to the outbox. No mail server was tried.
- No agency or family has used it.

## Needs a lawyer
- `src/app/privacy/page.tsx` and `src/app/terms/page.tsx` are drafts and say so in the code.
- Keeping pasted rule text inside one agency's account. The text belongs to the airlines and their publisher.
- What we owe an agency when a reading is wrong and a debit memo comes.

## The owner must supply
Web address, mail server, contact address, Stripe keys and two prices ($39 and $89 a month), a lawyer's review, a trademark search for the name, and the two checks above.

## Sample workspace
Every screen has something in it, and the agency, families, fares and rules are made up. `tests/api/sample.test.ts` checks this.

## Speed
Lighthouse on the production build, on one computer very busy with other work.
- Desktop, one run each: 100 for performance on five pages.
- Phone setting, middle of three runs: home 92, how it works 96, help 96, pricing 93, method 98. The lowest single run was 86, on the home page. An earlier single run, while the computer was also busy, gave 85 to 94.
- Accessibility, best practices and search: 100 on each page.
- The home page is about 278 KB with fonts and scripts, and has no photographs. On a laptop, up to 48 KB more loads early for the pages in the menu.
