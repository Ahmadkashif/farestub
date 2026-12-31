# Farestub

Farestub works out what a new travel date costs on a fare whose rule a person has to read. A travel agency pastes the ticket and the fare rule. Farestub shows the fees, stays, seasons and blackout dates it found, each with its exact words. The agent confirms them, adds the dates the family wants, and each date gets a price with every step, a stop with the rule behind it, or a question. It doesn't look up fares or issue tickets, and it can't promise that no debit memo will come.

![One change](docs/screenshots/change.png)

The quote goes out in English, Spanish, French, Portuguese or Tagalog. A saved note keeps the rule words, who confirmed them and the sum.

## Run it
Needs Node 24 or newer.

```sh
npm ci
npm run dev          # http://127.0.0.1:5237
```

The database is made on first start. "Try it with sample data" on the home page opens a made-up agency without an account. `npm run seed` makes a sample account you can sign in to.

For production: copy `.env.example` to `.env`, fill in what you need, then run `npm run build && npm start`, or `docker compose up --build`. `GET /api/health` answers 200 when the app and database work.

| Without this | What happens |
|---|---|
| `SMTP_URL` | Messages stay in an outbox: `npm run outbox` |
| Stripe keys | Everyone is on the free trial, and no payment page is shown |
| `CONTACT_EMAIL` | Contact page messages go to the outbox |

## Tests
```sh
npm run typecheck
npm test                       # reader, prices, messages, PDF, API, isolation between agencies
npx playwright install chromium
npm run test:e2e               # laptop and phone, with accessibility checks. PW_CHANNEL=chrome uses installed Chrome
npm run eval                   # the 40 changes below
npm run eval:real              # the nine real texts below. Downloads them into your data folder
```

## Does it work?
We compared it with the quick sum many desks use: the new fare, less the old fare, plus the first fee after the word "changes".

| Test | Farestub | Quick sum |
|---|---|---|
| 40 made-up changes worked by hand (`eval/tickets.ts`) | 40 right | 11 right |
| Of those, dates the rule forbids that still got a price | 0 | 11 |
| Change fee before and after departure, in nine real rule texts | 18 of 18 | 10 of 18 |

**The 40 changes.** The same person wrote the tickets, the answers and the program. This shows that the sum follows the rules as we understand them, not that every airline agrees. For some, the right answer is a question.

**The nine real texts.** Travelers and writers had published them. A person noted 47 facts in them. We kept the longest one unread until the reader was finished, and on that first try it had 10 of 11 facts right. After fixes it has all 47, so that figure comes after tuning. Expect less on a rule it has never seen. That is why every condition shows its words, and why a person confirms it. In four of the nine it handed no sentence back to a person. In the longest it handed back 14.

## Where the rule text goes
Rule text belongs to the airlines and their publisher. Farestub downloads none for its users and keeps no shared library. What an agent pastes stays with that one ticket in that agency's account, and is deleted with it.

## Where things are
| Folder | What |
|---|---|
| `src/engine` | Reading rules and tickets, dates, money, prices, messages, the note. Plain TypeScript, no framework |
| `src/product`, `src/client`, `src/app` | Screens and API |
| `src/server` | Accounts, agencies, plans, mail, files |
| `migrations` | Database changes, run on start |
| `eval` | The 40 changes and the real-text test |
| `brand` | Logo and colours |

## Backup and restore
`npm run backup` copies the database, files and secret to `backups/<time>`. It is safe while the app runs. To restore, stop the app, put those files in `DATA_DIR`, and start it again. Test a restore before you have customers.

See `STATUS.md` for what is proven and what isn't, `docs/PRODUCT.md`, `docs/MARKET.md` and `DATA_LICENSES.md`.

## Licence

Copyright (c) 2026 Ahmad Kashif. AGPL-3.0, see `LICENSE`: if you host a changed version for others, you must share your changes. Fonts, data and packages by others keep their own licences, listed in `DATA_LICENSES.md`.
