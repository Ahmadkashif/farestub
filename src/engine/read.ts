import { type Day, dayText, months, type Range, readDay, weekdays } from "./days.ts";
import { currencies, type Money, toMinor } from "./money.ts";

export type When = "before" | "after" | "any";
export type Way = "out" | "back" | "both" | "unsaid";
export type Stay = { n: number; unit: "hour" | "day" | "month" | "weekday"; from: "departure" | "arrival" };
export type Say =
  | { kind: "change"; when: When; allowed: boolean; fees: Money[]; per: "ticket" | "direction" | "unsaid" }
  | { kind: "noshow"; when: When; allowed: boolean; fees: Money[] }
  | { kind: "noshow-with"; how: "add" | "higher" | "only" }
  | { kind: "highest" }
  | { kind: "difference" }
  | { kind: "lower"; result: "lost" | "refund" | "no" }
  | { kind: "reprice"; when: When; fares: "today" | "issue" }
  | { kind: "min"; stay: Stay[] }
  | { kind: "max"; stay: Stay }
  | { kind: "season"; ranges: Range[]; way: Way }
  | { kind: "blackout"; ranges: Range[]; way: Way }
  | { kind: "days"; days: number[]; way: Way }
  | { kind: "travel"; from?: Day; until?: Day }
  | { kind: "validity"; months: number }
  | { kind: "advance"; days: number }
  | { kind: "child"; who: "child" | "infant" | "both"; free: boolean }
  | { kind: "each" }
  | { kind: "waiver" }
  | { kind: "none"; of: "min" | "max" | "season" | "blackout" | "days" | "travel" };
export type Condition = Say & { id: string; quote: string };
export type Unread = { id: string; quote: string; about: Topic };
export type Topic = "change" | "refund" | "min" | "max" | "season" | "blackout" | "days" | "travel" | "advance" | "other";
export type Reading = { conditions: Condition[]; unread: Unread[]; refunds: string[]; left: string[] };

const heads: [RegExp, Topic][] = [
  [/^(MINIMUM STAY|MIN(\.|IMUM)? ?STAY|MN\.)/, "min"], [/^(MAXIMUM STAY|MAX(\.|IMUM)? ?STAY|MX\.)/, "max"],
  [/^(SEASONALITY|SEASONS?|SE\.)/, "season"], [/^(BLACK ?OUTS?( DATES)?|BO\.)/, "blackout"], [/^(DAY\/TIME( APPLICATION)?|DA\.|DAYS OF TRAVEL)/, "days"],
  [/^(TRAVEL RESTRICTIONS|TRAVEL (DATES|PERIOD|VALIDITY)|TR\.)/, "travel"], [/^(ADVANCE (RESERVATIONS?|PURCHASE)(\/| AND )?(TICKETING)?|AP\.)/, "advance"],
  [/^DAYS?(?= ?:)/, "days"], [/^(REFUNDS?|CANCELLATIONS?|CANCEL)(?= ?[:=-])/, "refund"],
  [/^(PENALTIES|PE\.|VOLUNTARY CHANGES|VC\.|CHANGES?( FEES?| PENALTY)?$)/, "change"], [/^(VOLUNTARY REFUNDS|VR\.|REFUNDS?$)/, "refund"],
  [/^(ELIGIBILITY|EL\.|FLIGHT APPLICATION|FL\.|STOPOVERS?|SO\.|TRANSFERS?|TF\.|TRANSFERS\/RTGS|COMBINATIONS?|COMBINABILITY|CO\.|PERMITTED COMBINATIONS|SURCHARGES|SU\.|ACCOMPANIED TRAVEL|AC\.|SALES? RESTRICTIONS?|SR\.|TICKET ENDORSEMENTS?|TE\.|CHILDREN DISCOUNTS|CHILDREN|CD\.|TOUR CONDUCTOR|AGENT DISCOUNTS|OTHER DISCOUNTS|OD\.|MISCELLANEOUS|MD\.|HIP\/[A-Z ]*|HIGHER INTERMEDIATE|GROUPS?|TOURS?|DEPOSITS?|RULE APPLICATION[A-Z ]*|APPLICATION|RU\.|BAGGAGE|BOOKING CLASS)/, "other"],
];
/** "Category 16: Penalties", "16. PENALTIES", "PE.PENALTIES", "> 16 PENALTIES" */
const bare = (l: string) => l.replace(/^[>\s*•·-]+/, "").replace(/^(CATEGORY )?\d{1,2}[ .:)-]+/i, "").replace(/^([A-Z]{2})\.(?=[A-Z]{3})/, "").trim();
const system = /\bFOR (REISSUE|CANCEL|NO-?SHOW)|CHARGE [A-Z]{3} ?\d|MUST COMMENCE|NOT VALIDATED|(REQUIREMENTS|RESTRICTIONS|DATES) APPLY|CHANGES? (NOT )?PERMITTED\./;

const cur = `(?:${currencies.join("|")})`, sum = String.raw`\d[\d,]*(?:\.\d+)?`;
const amountRe = new RegExp(String.raw`\b(${cur}) ?(${sum})|(?<![\d.])(${sum}) ?(${cur})\b|(US\$|\$|£|€) ?(${sum})`, "g");
const sign: Record<string, string> = { US$: "USD", $: "USD", "£": "GBP", "€": "EUR" };
export function amounts(s: string): Money[] {
  return [...s.matchAll(amountRe)].flatMap((m) => {
    const currency = m[1] ?? m[4] ?? sign[m[5]], amount = toMinor((m[2] ?? m[3] ?? m[6]).replace(/,$/, ""), currency);
    return amount === null ? [] : [{ amount, currency }];
  });
}
const noShow = /\bNO[- ]?SHOWS?\b/;
const numbers: Record<string, number> = { ONE: 1, TWO: 2, THREE: 3, FOUR: 4, FIVE: 5, SIX: 6, SEVEN: 7, TEN: 10, TWELVE: 12, FOURTEEN: 14 };
const count = String.raw`(\d{1,3}|${Object.keys(numbers).join("|")})[ -]?(HOURS?|DAYS?|MONTHS?|YEARS?|WEEKS?|[DM])\b`;
function span(n: string, unit: string): Pick<Stay, "n" | "unit"> {
  const x = numbers[n] ?? +n, u = unit[0];
  return u === "H" ? { n: x, unit: "hour" } : u === "D" ? { n: x, unit: "day" } : u === "W" ? { n: x * 7, unit: "day" } : u === "Y" ? { n: x * 12, unit: "month" } : { n: x, unit: "month" };
}
const wayOf = (s: string): Way => (/IN EACH DIRECTION|(OUTBOUND|INBOUND)( AND | OR |\/)(INBOUND|OUTBOUND)|BOTH (WAYS|DIRECTIONS)/.test(s) ? "both" : /\bINBOUND|\bRETURN\b/.test(s) ? "back" : /\bOUTBOUND/.test(s) ? "out" : /\bEACH\b.*\bSECTOR/.test(s) ? "both" : /FIRST (INTERNATIONAL |TRANSATLANTIC )?SECTOR|DATE OF ORIGIN|COMMENC/.test(s) ? "out" : "unsaid");
// "Between A and B" is a period. "On A and B" is two single days. Any other "A and B" goes to a person.
const rangeRe = new RegExp(String.raw`(${dayText}) ?(?:THROUGH|THRU|TO|UNTIL|TILL|-|(?<=\bBETWEEN \1 ?)AND) ?(${dayText})`, "g");
const twoRe = new RegExp(String.raw`\bON (${dayText}) AND (${dayText})(?![\dA-Z])(?! ?(?:THROUGH|THRU|TO|UNTIL|TILL|-))`), pairRe = new RegExp(`${dayText} ?AND ?${dayText}`);
function ranges(s: string): Range[] {
  const two = twoRe.exec(s)?.slice(1).map(readDay);
  if (two) return two[0] && two[1] && two[0].length === two[1].length ? two.map((d) => ({ from: d!, to: d! })) : [];
  return [...s.matchAll(rangeRe)].flatMap((m) => {
    const from = readDay(m[1]), to = readDay(m[2]);
    return from && to ? [{ from: from.length === 10 && to.length === 5 ? from.slice(5) : from, to }] : [];
  });
}

// A weekday or a month as rules write them: FRI, FRIDAY, FRIDAYS. "May" is a month only after a word like "in".
const dayWord = `\\b(${weekdays.join("|")})(?:S|RS?|NES|UR)?(?:DAYS?)?\\b`;
const monthWord = String.raw`\b(?:JAN(?:UARY)?|FEB(?:RUARY)?|MAR(?:CH)?|APR(?:IL)?|JUNE?|JULY?|AUG(?:UST)?|SEPT?(?:EMBER)?|OCT(?:OBER)?|NOV(?:EMBER)?|DEC(?:EMBER)?)\b|(?<=\b(?:IN|DURING|OF|AND|OR|TO|THROUGH|THRU|UNTIL) )MAY\b`;
const limit = new RegExp(`${dayText}|${dayWord}|${monthWord}|\\b(?:IF|EXCEPT|UNLESS)\\b`);
/** Words that set no condition of their own. */
const plain = new Set("TRAVEL IS ARE BE WILL MUST THE A ON FROM FOR BETWEEN AND OR FLIGHT FLIGHTS DEPARTURE DEPARTURES DEPARTING COMMENCE COMMENCES COMMENCING PERMITTED ALLOWED VALID ONLY EVERY DATE DATES DAY DAYS BLACKOUT BLACKOUTS EMBARGO SEASON INCLUSIVE APPLY APPLIES OUTBOUND INBOUND RETURN".split(" "));
/** Words that say "not allowed". "No later than" is no refusal, and "no restrictions" is the opposite of one. */
const refused = /\bNOT\b|\bNO\b(?! (?:LATER|EARLIER)\b)|PROHIBITED|FORBIDDEN|EMBARGO|BLACK ?OUT/, refusedAll = /\bNOT (?:PERMITTED|ALLOWED|VALID)|PROHIBITED|FORBIDDEN|\bNO (?:[A-Z]+ )?(?:TRAVEL|DEPARTURES?|FLIGHTS?)\b(?!.*RESTRICTION)/;
const refuse = /\bNOT (PERMITTED|ALLOWED|VALID)\b/;
/** True when nothing is left of a date sentence after the parts we used. One unused condition, and the whole sentence goes to a person. */
function whole(s: string, used: RegExp, shut: boolean): boolean {
  if (/\bOUTBOUND\b/.test(s) && /\b(INBOUND|RETURN)\b/.test(s) && wayOf(s) !== "both") return false;
  let rest = s.replace(/^ORIGINATING [A-Z ]+? - /, (m) => (limit.test(m) ? m : "")).replace(used, " ").replace(/\bIN EACH DIRECTION\b|\bBOTH (WAYS|DIRECTIONS)\b|\bEACH ([A-Z]+ )?SECTOR\b|\bFIRST (INTERNATIONAL |TRANSATLANTIC )?SECTOR\b|\bDATE OF ORIGIN\b/g, " ");
  // "Permitted ... not permitted ..." in one sentence says two things.
  if (shut) { rest = rest.replace(refuse, " ").replace(/\bNO TRAVEL\b/, " "); if (/\b(PERMITTED|ALLOWED|VALID)\b/.test(rest)) return false; }
  return (rest.match(/[A-Z0-9]+/g) ?? []).every((w) => plain.has(w));
}

/** What one sentence says. An empty list means we couldn't read it. */
function hear(s: string, topic: Topic, when: When): Say[] {
  const out: Say[] = [], none = (of: "season" | "blackout" | "days" | "travel"): Say[] => (limit.test(s) || refusedAll.test(s) ? [] : [{ kind: "none", of }]);
  if (topic === "min" || topic === "max") {
    if (/\bNO (MINIMUM|MAXIMUM|MIN|MAX)|\b(NONE|NIL|NO RESTRICTIONS?|NOT REQUIRED|N\/A)\b/.test(s)) return [{ kind: "none", of: topic }];
    const from = /ARRIVAL/.test(s) ? "arrival" : "departure", first = /THE FIRST (SUN|MON|TUE|WED|THU|FRI|SAT)/.exec(s), m = new RegExp(count).exec(s);
    if (topic === "min") {
      if (first) return [{ kind: "min", stay: [{ n: weekdays.indexOf(first[1]), unit: "weekday", from }] }];
      return m ? [{ kind: "min", stay: [{ ...span(m[1], m[2]), from }] }] : [];
    }
    return m && !first ? [{ kind: "max", stay: { ...span(m[1], m[2]), from } }] : [];
  }
  if (topic === "season" || topic === "blackout") {
    if (/\bNO (BLACK ?OUT|SEASON)|\b(NONE|NIL)\b|NO .*RESTRICTIONS|ALL YEAR/.test(s)) return none(topic);
    if (/SEASON IS BASED ON DATE OF ORIGIN/.test(s) && !limit.test(s)) return [{ kind: "season", ranges: [], way: "out" }];
    const r = ranges(s);
    if (!r.length || /\b(IF|EXCEPT|UNLESS)\b/.test(s)) return [];
    const shut = /NOT (PERMITTED|ALLOWED|VALID)|NO TRAVEL|EMBARGO/.test(s);
    const two = twoRe.test(s), used = two ? twoRe : rangeRe;
    if ((!two && r.length !== s.match(rangeRe)?.length) || !whole(s, used, shut || topic === "blackout")) return [];
    return [{ kind: topic === "blackout" || shut ? "blackout" : "season", ranges: r, way: topic === "blackout" && wayOf(s) === "unsaid" ? "both" : wayOf(s) }];
  }
  if (topic === "days") {
    if (/NO DAY|\bNONE\b|NO .*RESTRICTIONS|ANY DAY|DAILY/.test(s)) return none("days");
    const span = `${dayWord} ?(?:THROUGH|THRU|TO|-) ?${dayWord}`, through = new RegExp(span).exec(s), days = new Set<number>();
    if (/\b(IF|EXCEPT|UNLESS|\d{3,4} ?(AM|PM)?)\b/.test(s)) return [];
    if (through) for (let a = weekdays.indexOf(through[1]), b = weekdays.indexOf(through[2]); ; a = (a + 1) % 7) { days.add(a); if (a === b) break; }
    else for (const m of s.matchAll(new RegExp(dayWord, "g"))) days.add(weekdays.indexOf(m[1]));
    const all = [...days].sort(), shut = refuse.test(s);
    if (!whole(s, new RegExp(through ? span : dayWord, through ? "" : "g"), shut)) return [];
    return all.length ? [{ kind: "days", days: shut ? [0, 1, 2, 3, 4, 5, 6].filter((x) => !days.has(x)) : all, way: wayOf(s) }] : [];
  }
  if (topic === "travel") {
    const d = [...s.matchAll(new RegExp(dayText, "g"))].map((m) => readDay(m[0])).filter((x): x is string => x?.length === 10);
    if (/NO TRAVEL.*RESTRICTIONS/.test(s)) return none("travel");
    if (refused.test(s) || (pairRe.test(s) && !new RegExp(rangeRe.source).test(s))) return [];
    // A weekday or a month beside the dates is a condition of its own.
    if (new RegExp(`${dayWord}|${monthWord}`).test(s.replace(new RegExp(dayText, "g"), " "))) return [];
    if (/\b(IF|EXCEPT|UNLESS)\b/.test(s) || !d.length) return [];
    if (/ON\/AFTER.*ON\/BEFORE/.test(s) && d.length === 2) return [{ kind: "travel", from: d[0], until: d[1] }];
    if (d.length === 1 && /COMPLETED|ON\/BEFORE|NO LATER|UNTIL| BY /.test(s)) return [{ kind: "travel", until: d[0] }];
    if (d.length === 1 && /ON\/AFTER|ON OR AFTER|FROM/.test(s)) return [{ kind: "travel", from: d[0] }];
    return d.length === 2 ? [{ kind: "travel", from: d[0], until: d[1] }] : [];
  }
  if (topic === "advance") { const m = /AT LEAST (\d{1,3}) DAYS? BEFORE DEPARTURE|(\d{1,3}) DAYS? (?:ADVANCE|BEFORE|PRIOR)/.exec(s); return m ? [{ kind: "advance", days: +(m[1] ?? m[2]) }] : []; }

  // Changes and their fees.
  if (/WAIVED FOR (THE )?(DEATH|CHANGES DUE TO DEATH)|DEATH CERTIFICATE/.test(s)) out.push({ kind: "waiver" });
  if (/HIGHEST/.test(s) && /FEE|PENALT|CHARGE/.test(s)) out.push({ kind: "highest" });
  if (/PER (EACH )?TRANSACTION|EACH (CHANGE )?TRANSACTION|EACH TIME/.test(s)) out.push({ kind: "each" });
  const kids = /\b(INFANTS?|CHILD(REN)?)\b/.test(s) && !amounts(s).length;
  if (kids && /INFANTS?.{0,25}NOT CHARGED/.test(s)) out.push({ kind: "child", who: "infant", free: true });
  if (kids && /DISCOUNTS?|FREE|NO CHARGE|WAIVED/.test(s)) {
    if (/INFANTS? (IS |ARE )?(FREE|NO CHARGE|WAIVED)/.test(s)) out.push({ kind: "child", who: "infant", free: true });
    if (/CHILD(REN)?(\/INFANTS?)? DISCOUNTS?/.test(s)) out.push({ kind: "child", who: /CHILD(REN)?\/INFANT/.test(s) ? "both" : "child", free: false });
    else if (/INFANTS? DISCOUNTS?/.test(s)) out.push({ kind: "child", who: "infant", free: false });
  }
  if (noShow.test(s) && /IN ADDITION|ADDITIONAL|ON TOP|\bPLUS\b/.test(s)) out.push({ kind: "noshow-with", how: "add" });
  if (noShow.test(s) && /WHICHEVER IS (THE )?HIGHER|HIGHER OF/.test(s)) out.push({ kind: "noshow-with", how: "higher" });
  if (/LOWER/.test(s) && /NO REFUND|NOT (BE )?REFUND|NON-?REFUNDABLE|IGNORE|FORFEIT|\bLOST\b/.test(s)) out.push({ kind: "lower", result: "lost" });
  else if (/LOWER/.test(s) && /REFUND (THE )?(RESIDUAL|DIFFERENCE)|(RESIDUAL|DIFFERENCE).{0,30}REFUND/.test(s)) out.push({ kind: "lower", result: "refund" });
  else if (/(FARE|AMOUNT).{0,120}EQUAL (TO )?(OR|\/) ?(HIGHER|GREATER)|TO A LOWER FARE NOT|LOWER FARE NOT/.test(s)) out.push({ kind: "lower", result: "no" });
  if (/\b(PAYS?|CHARGE|COLLECT|PLUS|ADD|\+)\b.{0,20}(DIFFERENCE IN FARE|FARE DIFFERENCE|THE DIFFERENCE|FARE DIFF)|^\W*(ANY |PLUS |AND )?(FARE DIFF(ERENCE)?|DIFFERENCE IN FARES?)( APPLIES| IF ANY| MAY APPLY)?\W*$/.test(s)) out.push({ kind: "difference" });
  if (/REPRICE|RE-PRICE|RECALCULATE/.test(s)) {
    const w: When = /BEFORE DEPARTURE|PRIOR TO DEPARTURE/.test(s) ? "before" : /AFTER DEPARTURE/.test(s) ? "after" : when;
    if (/HISTORICAL|ORIGIN ?AL TICKET|ORIGINAL ISSUE|PREVIOUS TICKET/.test(s) && !/CURRENT|TODAY/.test(s)) out.push({ kind: "reprice", when: w, fares: "issue" });
    else if (/CURRENT|TODAY|DATE OF (TICKET )?REISSU/.test(s) && !/HISTORICAL/.test(s)) out.push({ kind: "reprice", when: w, fares: "today" });
  }
  const life = new RegExp(`VALID(?:ITY)?\\b.{0,30}?${count}`).exec(s);
  if (life && /TICKET|TKT/.test(s)) { const x = span(life[1], life[2]); if (x.unit === "month") out.push({ kind: "validity", months: x.n }); }
  if (/^(CHANGES? )?MUST BE WITHIN (TICKET|TKT) VALIDITY|WITHIN (TICKET|TKT) VALIDITY\W*$/.test(s)) out.push({ kind: "validity", months: 12 });

  const w: When = /\b(BEFORE|PRIOR TO|PRE) ?-?DEP/.test(s) ? "before" : /\b(AFTER|POST) ?-?DEP/.test(s) ? "after" : when;
  const word = "(?:CHANGES?|REISSUES?|REVALIDATIONS?|REBOOKINGS?|RE-?ISSUE|DATE CHANGES?|CHANGEABLE)", change = new RegExp(`\\b${word}\\b`).test(s);
  const narrow = /\b(EXCEPT|UNLESS|ONLY|IF|TO(?! (ANY )?DATE)|NAME|ROUTE|ROUTING|DOMESTIC|WHEN|FROM BASIC|EOU|ERU|FARE TYPES?|CLASS|UPGRADES?)\b/.test(s.replace(/IF ANY/g, ""));
  const shut = new RegExp(`\\b${word}(?:[/ ,]+${word})*(?: (?:ARE|IS))? NOT (?:PERMITTED|ALLOWED|POSSIBLE)|\\bNO ${word}\\b(?! (?:FEE|CHARGE))|NON-? ?CHANGE?ABLE|NOT CHANGEABLE`).test(s);
  const free = /CHANGES? (ARE )?(PERMITTED|ALLOWED)( (FREE( OF CHARGE)?|WITHOUT CHARGE|AT NO CHARGE))?\W*$|NO (CHARGE|FEE) FOR (REISSUE|CHANGE|REVALIDATION)|CHANGE( FEE)?S?\W+(FREE|NIL|NONE|NO CHARGE|WITHOUT CHARGE|FREE OF CHARGE)\b|FREE (DATE )?CHANGES?\W*$/.test(s);
  const money = amounts(s), fees = money.filter((m, i) => money.findIndex((x) => x.currency === m.currency) === i);
  const several = money.some((m) => money.some((x) => x.currency === m.currency && x.amount !== m.amount));
  if (shut && !several) {
    if (noShow.test(s)) out.push({ kind: "noshow", when: w, allowed: false, fees: [] });
    else if (!narrow) out.push({ kind: "change", when: w, allowed: false, fees: [], per: "unsaid" });
  } else if (fees.length && !several && !narrow && !/WAIVED|CREDIT|DEPOSIT|SERVICE FEE|AGENCY/.test(s)) {
    const per = /PER (DIRECTION|SECTOR|COMPONENT|FARE COMPONENT|WAY|COUPON)|EACH WAY/.test(s) ? "direction" : /PER (TICKET|PASSENGER|PERSON|PAX)/.test(s) ? "ticket" : "unsaid";
    if (noShow.test(s)) out.push({ kind: "noshow", when: w, allowed: true, fees });
    else if (change || /\bCHARGE\b|\bFEE\b|PENALT/.test(s) || w !== when) out.push({ kind: "change", when: w, allowed: true, fees, per });
  } else if (free && !narrow && !/\b(ONE|1|FIRST|TWO|2) (FREE|DATE|CHANGE)/.test(s)) out.push({ kind: "change", when: w, allowed: true, fees: [], per: "unsaid" });
  return out;
}

const chatter = /^[\d\W]*$|^\W*TICKET VALIDITY\W*$|^\[.*OMITTED\]$|^(NOTE|TEXT BELOW|END|OR|AND|AND\/OR|PROVIDED|PAGE|GENERAL RULE)?\W*$|NOT VALIDATED FOR AUTOPRICING|^\W*PAGE \d|GENERAL RULE FOLLOWS|^REFER TO REFUND/;
type Piece = { quote: string; text: string; broke: boolean };

/** A sentence about dates that runs on over the line: "not permitted on Fridays" and then "in December". */
const joins = "IN|ON|FROM|THROUGH|THRU|TO|UNTIL|AND|OR|DURING|BETWEEN|EXCEPT|UNLESS|IF";
const runsOn = (a: string, b: string) => !!a.trim() && !/[.;]\s*$/.test(a) && limit.test(b.toUpperCase()) && (new RegExp(`(\\b(${joins})|[,/])\\s*$`, "i").test(a) || new RegExp(`^\\s*(${joins})\\b`, "i").test(b));

/** The point in "FRI. AND SUN. IN DEC" ends no sentence. */
const shortDot = new RegExp(`\\b((?:${[...weekdays, ...months].join("|")})[A-Z]{0,2})\\.(?=\\s+(?:${joins})\\b)`, "gi");

/** Splits the pasted text into sentences and keeps the exact words of each. */
function pieces(lines: string[], wrapped: boolean): Piece[] {
  const src = lines.join("\n").replace(shortDot, "$1\u2024"), out: Piece[] = [];
  const cut = wrapped ? /\.(?=\s|$)|[-.*]{4,}|\bNOTE\s*-|\n\s*\n|\n[ \t]*-+[ \t]*(?=\n|$)|(?<=\n)\s*(?=(?:OUTBOUND|INBOUND)\s+-)|(?<=\n)(?=[ \t]*(?:CHANGES\/CANCELLATIONS|CANCELLATIONS|CHANGES|BEFORE DEPARTURE|AFTER DEPARTURE|ANY ?TIME)[ \t]*(?:\n|$))/g : /\n|;|\.(?=\s|$)|[-.*]{4,}/g;
  let at = 0, broke = true;
  const push = (end: number, next: boolean) => { const q = src.slice(at, end).replaceAll("\u2024", ".").trim(); if (q) out.push({ quote: q.replace(/\s*\n\s*/g, "\n"), text: tidy(q), broke }); broke = next; };
  for (const m of src.matchAll(cut)) { push(m.index, /[-.*]{4,}|\n[ \t]*-/.test(m[0])); at = m.index + m[0].length; }
  push(src.length, false);
  return out;
}
const tidy = (q: string) => q.toUpperCase().replace(/^[>\s]+/gm, "").replace(/\/\s*\n\s*/g, "/").replace(/\s+/g, " ").replace(/[’‘]/g, "'").replace(/[–—]/g, "-").replace(/\/ (?=[A-Z])/g, "/").trim();

export function readRules(text: string): Reading {
  const wrapped = system.test(text.toUpperCase().replace(/\s+/g, " "));
  const r: Reading = { conditions: [], unread: [], refunds: [], left: [] };
  const blocks: { topic: Topic; name: string; lines: string[]; lead?: string }[] = [{ topic: "change", name: "", lines: [] }];
  // Text copied from an e-mail often has an empty line after every line. Those say nothing.
  let src = text.replace(/\r/g, "").replace(/[\t\u00a0]/g, " ").replace(/[ ]+$/gm, "");
  if ((src.match(/\n\n+/g)?.length ?? 0) > (src.match(/[^\n]\n(?!\n)/g)?.length ?? 0) * 2) src = src.replace(/\n\n/g, "\n");
  for (const raw of src.split("\n")) {
    const l = bare(raw), up = l.toUpperCase(), hit = heads.find(([re]) => re.test(up));
    const word = hit?.[0].exec(up)?.[0] ?? "", rest = l.slice(word.length);
    const heading = hit && (!rest.trim() || /^ ?[:=/-]/.test(rest) || (wrapped ? !/^ (REQUIREMENTS?|RULES|IS|ARE|PERMITTED|NOT|DATES|APPL|IN|AT|AND|OR)\b/i.test(rest) && l === up && /^ {2,}/.test(rest) : hit[1] !== "other"));
    if (heading && hit) { const first = rest.replace(/^[\s:=-]+/, ""); blocks.push({ topic: hit[1], name: word, lines: [first], lead: wrapped || !first ? "" : l.slice(0, l.length - first.length) }); if (!wrapped && rest.replace(/^[\s:=-]+/, "")) blocks.push({ topic: "change", name: "", lines: [] }); continue; }
    const line = raw.replace(/^>+ ?/, ""), last = blocks.at(-1)!, b = !last.name && !last.lines.length && blocks.at(-2)?.lead ? blocks.at(-2)! : last;
    if (!wrapped && (b.topic === "days" || b.topic === "season" || b.topic === "blackout") && runsOn(b.lines.at(-1) ?? "", line)) { b.lines.push(`${b.lines.pop()!.trimEnd()} ${line.trim()}`); continue; }
    last.lines.push(line);
  }
  let n = 0;
  const add = (s: Say, quote: string) => {
    const same = r.conditions.find((c) => { const { id: _i, quote: _q, ...x } = c; return JSON.stringify(x) === JSON.stringify(s); });
    if (!same) r.conditions.push({ ...s, id: `c${++n}`, quote });
  };
  for (const b of blocks) {
    const list = pieces(b.lines, wrapped);
    // "MIN STAY: 5 DAYS" is quoted with its heading.
    if (b.lead && list[0]) list[0].quote = b.lead + list[0].quote;
    if (b.topic === "other") {
      if (list.length) r.left.push(b.name);
      // These parts aren't about changes, but a sentence in them can be.
      for (const p of list) if (/\b(CHANGES?|REISSUE|REBOOK(ING)?|NO[- ]?SHOWS?)\b/.test(p.text)) r.unread.push({ id: `u${++n}`, quote: p.quote, about: "change" });
      continue;
    }
    let gap: Unread | undefined, topic = b.topic, both = false, when: When = "any", block: When = "any", note = false;
    for (const p of list) {
      let s = p.text;
      if (p.broke && note) when = block;
      if (b.topic === "change" || b.topic === "refund") for (;;) {
        // Headings inside the penalties part: what the words below them are about, and when they hold.
        const t = /^(CHANGES\/CANCELLATIONS|CANCELLATIONS\/CHANGES|CANCELLATIONS?|CHANGES?)(?: ?[:-])? (?=BEFORE DEP|AFTER DEP|ANY ?TIME|PER |CHARGE|NOTE|TICKET IS|CHANGES? |CANCELLATIONS? )/.exec(s) ?? /^(CHANGES\/CANCELLATIONS|CANCELLATIONS\/CHANGES|CANCELLATIONS?|CHANGES?|REFUNDS?) ?:?$/.exec(s);
        if (t) { both = t[1].includes("/"); topic = /^(CANCEL|REFUND)/.test(t[1]) && !both ? "refund" : "change"; block = when = "any"; note = false; s = s.slice(t[0].length); continue; }
        const w = /^(BEFORE DEPARTURE|AFTER DEPARTURE|ANY ?TIME)( OF JOURNEY)?(?: ?[:-](?= |$))?(?: |$)/.exec(s);
        if (w && wrapped) { when = w[1][0] === "B" ? "before" : w[1][0] === "A" && w[1][1] === "F" ? "after" : "any"; if (!note) block = when; s = s.slice(w[0].length); continue; }
        break;
      }
      if (!s) continue;
      if (/NOT VALIDATED FOR AUTOPRICING|^TEXT BELOW/.test(s)) { note = true; const rest = s.replace(/^.*?NOT VALIDATED FOR AUTOPRICING/, "").trim(); if (!rest) continue; s = rest; }
      if (chatter.test(s)) continue;
      const said: Say[] = [];
      let about = topic;
      if (topic === "refund") {
        if (both && noShow.test(s)) about = "change";
        else { r.refunds.push(p.quote); continue; }
      }
      if (about === "change" && /\bFOR (CANCEL|REFUND)|\bCANCELLATIONS? (NOT )?PERMITTED|NON-?REFUNDABLE/.test(s) && !/CHANGE|REISSUE|LOWER|NO-?SHOW/.test(s)) { r.refunds.push(p.quote); continue; }
      if (!wrapped && b.topic === "change") {
        // A consolidator's line: several facts between commas, each with its own word.
        if (/^(REFUND|CANCEL|NON-? ?REFUND|TICKET IS NON)/.test(s)) { r.refunds.push(p.quote); continue; }
        const parts = s.split(/\s*(?:,(?!\d{3})| ?\/ ?(?=[A-Z]{3} ?\d|\D{0,3}\d|NO|FARE|DATE|AFTER|BEFORE)|\||\+|(?<=\d) AND (?=[A-Z]{3} ?\d))\s*/).filter(Boolean);
        let lead = "", missed = false;
        for (const x of parts) {
          if (/REFUND|CANCEL/.test(x)) { lead = "REFUND"; continue; }
          const key = /NO[- ]?SHOW/.exec(x)?.[0] ?? /DATE CHANGE|CHANGE|REISSUE|REBOOK/.exec(x)?.[0];
          if (key) lead = key; else if (lead === "REFUND") continue;
          const h = hear(key || !lead || !amounts(x).length ? x : `${lead} ${x}`, "change", "any");
          said.push(...h); if (!h.length) missed = true;
        }
        if (missed && !(said.length && hear(s, "change", "any").length)) { r.unread.push({ id: `u${++n}`, quote: p.quote, about: "change" }); }
        else if (!said.length && lead !== "REFUND") r.unread.push({ id: `u${++n}`, quote: p.quote, about: "change" });
        else if (!said.length) r.refunds.push(p.quote);
        for (const x of said) add(x, p.quote);
        continue;
      }
      said.push(...hear(s, about, when));
      if (!said.length && about === "advance") continue;
      if (!said.length) {
        const last = r.unread.at(-1);
        if (gap === last && last?.about === about) last.quote += `\n${p.quote}`; else { gap = { id: `u${++n}`, quote: p.quote, about }; r.unread.push(gap); }
        continue;
      }
      gap = undefined;
      // Another fact was read here, but not the money. An amount is never passed over in silence.
      if (about === "change" && amounts(s).length && !said.some((x) => (x.kind === "change" || x.kind === "noshow") && x.fees.length)) r.unread.push({ id: `u${++n}`, quote: p.quote, about });
      for (const x of said) {
        const last = r.conditions.at(-1);
        // "3 days after arrival, and not before the first Sunday": one condition with two parts.
        if (x.kind === "min" && last?.kind === "min") { last.stay.push(...x.stay.filter((y) => !last.stay.some((z) => JSON.stringify(z) === JSON.stringify(y)))); last.quote += `\n${p.quote}`; continue; }
        if (x.kind === "season" && !x.ranges.length) { const q = r.conditions.findLast((c) => c.kind === "season"); if (q?.kind === "season") { q.way = "out"; q.quote += `\n${p.quote}`; } else r.unread.push({ id: `u${++n}`, quote: p.quote, about }); continue; }
        add(x, p.quote);
      }
    }
  }
  // The same sentence is often printed for each part of the rule. It is settled once.
  const seen = new Set<string>();
  r.unread = r.unread.filter((u) => { const k = tidy(u.quote).replace(/\W+/g, " ").trim(); return k && !seen.has(k) && seen.add(k); });
  return r;
}
