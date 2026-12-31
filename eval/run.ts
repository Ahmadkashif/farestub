import { runTickets } from "./tickets.run.ts";

const r = runTickets();
for (const w of r.wrong) console.log(w);
console.log(`${r.of} tickets worked by hand. Farestub: ${r.right} right. The quick sum: ${r.simple} right, and it gave a price for ${r.unsafe} dates the rule does not allow.`);
if (r.wrong.length) process.exit(1);
