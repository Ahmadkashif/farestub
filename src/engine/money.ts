/** Amounts are whole numbers of the smallest coin, so sums are exact. */
const digits: Record<string, number> = { JPY: 0, KRW: 0, VND: 0, XOF: 0, XAF: 0, UGX: 0, RWF: 0, CLP: 0, PYG: 0, KWD: 3, BHD: 3, OMR: 3, JOD: 3, TND: 3, IQD: 3, LYD: 3 };
export const currencies = ("USD CAD GBP EUR AUD NZD CHF SEK NOK DKK PLN CZK HUF AED SAR QAR OMR KWD BHD JOD TND IQD LYD EGP MAD DZD ILS TRY NGN GHS KES UGX TZS RWF ETB ZAR XOF XAF ZMW MUR INR PKR BDT LKR NPR PHP IDR MYR SGD THB VND KRW JPY CNY HKD TWD MXN BRL COP PEN CLP PYG ARS DOP JMD TTD HTG").split(" ");
export type Money = { amount: number; currency: string };
export const places = (currency: string) => digits[currency] ?? 2;

/** "1,250.50" to 125050. Null when it isn't a plain amount in this currency. */
export function toMinor(text: string, currency: string): number | null {
  const t = text.trim().replace(/,(?=\d{3}(\D|$))/g, ""), p = places(currency), m = /^(\d{1,10})(?:\.(\d+))?$/.exec(t);
  if (!m) return null;
  const cents = m[2] ?? "";
  if (/[1-9]/.test(cents.slice(p))) return null;
  return Number(m[1]) * 10 ** p + Number((cents.slice(0, p) + "0".repeat(p)).slice(0, p) || 0);
}
export function plain(amount: number, currency: string) {
  const p = places(currency), a = Math.abs(amount), whole = Math.floor(a / 10 ** p).toString().replace(/\B(?=(\d{3})+$)/g, ",");
  return (amount < 0 ? "-" : "") + whole + (p ? "." + String(a % 10 ** p).padStart(p, "0") : "");
}
/** "USD 1,250.50": the way tickets write it, the same in every language. */
export const show = (amount: number, currency: string) => `${currency} ${plain(amount, currency)}`;
/** Rounds half up. The rate is how much of `to` one unit of `m.currency` buys. */
export const convert = (m: Money, to: string, rate: number) => Math.round((m.amount / 10 ** places(m.currency)) * rate * 10 ** places(to) + 1e-7);
