# Farestub: what it does and how we know it works

Written December 31, 2026.

## Who it is for
The owner or ticketing agent of a small travel agency that sells net fares to families flying home: Lagos, Accra, Manila, Dhaka, Karachi, Addis Ababa. They buy through a consolidator. The reservation system can't reprice the change by itself, because the airline filed no automatic change rules for that fare. So the agent reads capital letters and does the sum by hand.

## The job
A family calls. The wedding moved. What does each new return date cost, and is it allowed?

1. Open the sample, or sign up.
2. Start a change: paste the ticket (fare, taxes, dates, passengers) or type it.
3. Paste the fare rule text from the reservation system or the consolidator's sheet. Farestub reads out the conditions: change fee before and after departure, no-show, minimum and maximum stay, season, blackout dates, days of the week, what happens when the new fare is lower. Each one shows the exact words it came from.
4. The agent confirms or corrects each condition. Sentences about changes that Farestub could not read are listed, and the agent has to settle each one.
5. Add the new dates, with the fare and taxes the reservation system shows for each.
6. Each date gets a price with every step shown, or a clear stop with the rule that stops it, or a question to answer first.
7. Send the family a quote in their language: message to paste, or a page with a link where they choose a date.
8. Keep the note: a PDF with the rule words, who confirmed them, the sum, and the date. It is the answer if the airline sends a debit memo.
9. Later, write down what happened: reissued, debit memo received, disputed, won or paid.

## Words we use
- **Same fare**: the new date is sold at the fare already on the ticket. Its stay, season and day rules must hold.
- **Other fare**: the new date is sold at another fare. That fare has its own rules, so the agent pastes them too, or signs that they checked them.
- **Flown part**: what the outbound was worth, when it was already used.

## What it refuses
- To look up fares, seats or taxes. The agent brings them from their own system.
- To keep a shared library of fare rules. The text belongs to the airlines and their publisher. It stays with the one ticket, in the agency's own workspace, and goes when the ticket goes.
- To issue a ticket, or to say that no debit memo will come.
- To guess. An open question stops the price until a named person answers it.

## Acceptance criteria
1. A new user goes from sign-up to a sent quote and a saved note without help, on a laptop and at 360 px.
2. Rule text is read in both styles: the reservation system's capital letters and a consolidator's short lines. Each condition shows its exact words.
3. No sentence about changes, no-show, stay, season or blackout is dropped in silence. What isn't read is listed and must be settled.
4. Reading is measured on real rule texts that travelers published, beside the simple way (the first amount after "changes"). One text is kept unread until the reader is finished. The result is published.
5. 40 tickets worked by hand give the hand-worked total and verdict.
6. A date that breaks minimum stay, maximum stay, season, blackout, day of the week or ticket validity is stopped, with the rule's words.
7. Partly used tickets, no-shows, children and infants, several fares on one ticket, a lower new fare, and fees in another currency are each priced or asked about, and each has a test.
8. Money is exact in every currency we offer, including those with no cents and with three decimals.
9. The quote is made in five languages, and the family can choose a date from a link and see only their own quote.
10. The note can't be changed after it is saved. A later correction makes a new version.
11. One workspace can't read or change another's tickets, rules, quotes, notes, people or files. Tests prove it for every address with an id.
12. Every page passes axe WCAG 2.1 AA at 360 and 1280 px. The full job works with no outside key.
