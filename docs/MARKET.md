# Farestub: market

Checked December 31, 2026. "Search" means we read a search summary and did not open the page. No agency was asked.

## Who buys
The owner of a small travel agency that sells net fares to families flying home, most often from a storefront: Lagos, Accra, Manila, Dhaka, Karachi, Addis Ababa. They buy through a consolidator. The reservation system can't reprice the change by itself when the airline filed no automatic change rules, so a person reads the rule.

**How many.** The Airlines Reporting Corporation counted 9,879 agency locations in the United States in August 2026 ([ARC newsroom](https://www2.arccorp.com/about-us/newsroom/), search). If one in ten lives mainly on these fares, that is about 1,000. The one in ten is a guess. Many small agencies are not in the count, because they issue through a consolidator, so the true number may be higher. Consolidators are a second kind of buyer: one of them serves hundreds of agencies.

## What a mistake costs
When an agent collects too little, the airline sends a debit memo.

- The average memo in the United States was $289 in 2015, and about 493,000 were issued that year (search, travel trade press). Commissions were the first cause, fares and taxes the next.
- In 2017 about one memo came for every 335 tickets (same).
- We found no newer totals, and none for date changes alone.
- Some airlines add a fee for the memo itself. Delta lists its fees on [its agency pages](https://pro.delta.com/content/agency/global/en/policy-library/distribution-and-revenue-recovery/debit-memo-policies-and-fees.html) (search).

The bigger cost is probably time on the phone. We have no measurement of it.

## What they pay now
| What | Price | Source |
|---|---|---|
| Free reissue calculators and a memo risk checker from Innovate Solution | free | [Its calculator](https://www.innovatesolution.com/ticket-reissue-calculator). The agent types in the numbers |
| ReservationHub, runs a whole agency | from $99 a month | [SaaSworthy](https://www.saasworthy.com/product/reservationhub/pricing), search |
| Amadeus Ticket Changer | not public | Its guarantee covers fares filed with automatic change rules (search) |
| The consolidator's own desk | A$15 online, A$30 by a consultant, for each change | [Consolidated Travel, August 2024](https://www.consolidated.travel/media/1179/consolidatedtravel-servicefees.pdf) |
| An agency's own change fee to the family | $50 to $75 on two public price lists | [Cape to Cairo](https://www.capecairo.com/airfare/airterms.html) and [FlyFareReservation](https://flyfarereservation.com/terms) |

**The strongest rival is free.** A reissue calculator does the sum once the agent knows the numbers. The other rival is a call to the consolidator, who answers when they can.

**Where we are better:** we start from the rule text. Farestub finds the conditions, shows the words behind each, stops a date that breaks one, and keeps the proof. **Where we are not:** we don't look up fares, seats or taxes, and we don't issue the ticket. The agent moves between two screens.

## Demand and supply
Our estimate, made from the prices above, for each 100 agencies that work out changes by hand.

| Price a month | Agencies that would pay, of 100 | Sales a month |
|---|---|---|
| $15 | 34 | $510 |
| $39 | 26 | $1,014 |
| $69 | 13 | $897 |
| $99 | 7 | $693 |
| $149 | 3 | $447 |

![Monthly sales by price](demand.svg)

**Cost to serve:** a small server at about $20 a month for hundreds of agencies, card fees near 3% plus 30 cents, and support. We guess $4 an agency a month, nearly all of it support. No fare data is bought.

**Chosen price:** **Desk**, $39 a month, 60 changes and 3 people. **Office**, $89 a month, 400 changes and 15 people. Trial: 30 days and 15 changes. $39 is less than one change fee on the two public price lists above, so one paid change covers the month.

With 1,000 agencies and 26 in 100 paying, that is about $10,100 a month. A small business for one or two people. It grows through consolidators, who could offer it to every agency they serve.

## First 100 customers
1. Storefront agencies in Houston, the Bronx, Queens, Daly City, Chicago and the Washington suburbs, found on a map and visited with a laptop.
2. Two or three consolidators, who answer the same rule questions all day.
3. Trade groups and training courses for ticketing agents.

Offer to work out the next real change at the desk, together, for free.

**First message, for the owner to send:**

> Subject: The next family that wants to move their return
>
> Hello [name], when a family calls to change a date on a net fare, who reads the rule and does the sum? I made a tool for that. You paste the rule, it shows you the fee, the stay and the blackout dates with the exact words, and it prices each new date step by step. You keep a note in case a debit memo comes. May I do your next one with you? It's free, and it takes about ten minutes.

## Still needs the owner
- A working ticketing agent to read ten rules beside the program, with rules from their own system.
- Native speakers to read the Spanish, French, Portuguese and Tagalog messages.
- A lawyer's view on keeping pasted rule text inside one agency's own account. The airlines and their publisher own that text.
- Web address, mail server, Stripe keys and two prices, a trademark search.
