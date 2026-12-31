# Data, fonts and code we use

## In this repository
| What | Where | Licence | Words of the licence |
|---|---|---|---|
| Fare rules, tickets, families and agencies in samples, tests and pictures | `src/product/`, `eval/tickets.ts`, `tests/` | Made up for this product, in the usual style of such texts | |
| Sofia Sans and Sofia Sans Extra Condensed fonts | `public/fonts/`, cut down to the letters we use | SIL Open Font License 1.1 | "The OFL allows the licensed fonts to be used, studied, modified and redistributed freely as long as they are not sold by themselves." Full text in `public/fonts/OFL.txt` |
| Drawings and logo | `src/`, `brand/` | Drawn for this product | |

## Not in this repository
**Airlines' fare rules.** Rule text belongs to the airlines and their publisher, and agencies see it under their own contracts. Farestub ships none of it, downloads none of it, and keeps no shared library. What an agent pastes stays with that one ticket in that agency's account, and is deleted with it.

**The texts behind the reading test.** We measured the reader on nine rule texts that travelers and travel writers had published. They are not ours to give away, so they are not here. `eval/real.ts` holds the facts we wrote down from each and the public address it came from. `npm run eval:real` downloads them into your own data folder. Seven are quoted in questions and answers on [Travel Stack Exchange](https://travel.stackexchange.com), whose posts are under Creative Commons Attribution-ShareAlike, one is on maphappy.org, and one is on a personal page at web.mit.edu.

**Code packages.** Next.js, React, better-auth, better-sqlite3, pdf-lib, fflate, nodemailer, stripe, zod and what they need. Licences are MIT, Apache-2.0, ISC, BSD, 0BSD, MIT-0, MPL-2.0 (lightningcss), LGPL-3.0-or-later (the libvips library inside sharp, used unchanged) and CC-BY-4.0 (caniuse-lite data). No package is limited to non-commercial use.
