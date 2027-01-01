import type { Day } from "./days.ts";
import { show } from "./money.ts";

export const langs = { en: "English", es: "Español", fr: "Français", pt: "Português", tl: "Tagalog" } as const;
export type Lang = keyof typeof langs;
export const htmlLang: Record<Lang, string> = { en: "en", es: "es", fr: "fr", pt: "pt", tl: "fil" };
/** What the family was told, exactly as it was sent. */
export type Offer = { id: string; out: Day; back: Day | null; total: number; credit: number };
export type Quote = { currency: string; people: number; route: string; offers: Offer[]; not: { out: Day; back: Day | null }[]; until: Day; by: string; at: string; /** The day it was made. Quotes from before this was kept have none. */ on?: Day; lang: Lang };
type Words = Record<Lang, string>;
export const words = {
  title: { en: "New dates for your ticket", es: "Nuevas fechas para su boleto", fr: "Nouvelles dates pour votre billet", pt: "Novas datas para a sua passagem", tl: "Mga bagong petsa para sa ticket ninyo" },
  hello: { en: "Here is what each new date costs.", es: "Esto cuesta cada nueva fecha.", fr: "Voici le prix de chaque nouvelle date.", pt: "Este é o preço de cada nova data.", tl: "Ito ang bayad sa bawat bagong petsa." },
  out: { en: "Going", es: "Ida", fr: "Aller", pt: "Ida", tl: "Alis" },
  back: { en: "Return", es: "Regreso", fr: "Retour", pt: "Volta", tl: "Balik" },
  all: { en: "for everyone on the ticket", es: "por todos los pasajeros del boleto", fr: "pour tous les passagers du billet", pt: "para todos os passageiros da passagem", tl: "para sa lahat ng nasa ticket" },
  includes: { en: "The price includes the airline's fee, the fare difference, taxes and our service fee.", es: "El precio incluye el cargo de la aerolínea, la diferencia de tarifa, los impuestos y nuestro cargo por servicio.", fr: "Le prix comprend les frais de la compagnie, la différence de tarif, les taxes et nos frais de service.", pt: "O preço inclui a taxa da companhia aérea, a diferença de tarifa, os impostos e a nossa taxa de serviço.", tl: "Kasama sa presyo ang singil ng airline, ang dagdag sa pamasahe, mga buwis at ang service fee namin." },
  not: { en: "These dates are not possible with this ticket:", es: "Estas fechas no son posibles con este boleto:", fr: "Ces dates ne sont pas possibles avec ce billet :", pt: "Estas datas não são possíveis com esta passagem:", tl: "Hindi puwede sa ticket na ito ang mga petsang ito:" },
  until: { en: "We hold these prices until", es: "Mantenemos estos precios hasta el", fr: "Nous gardons ces prix jusqu'au", pt: "Mantemos estes preços até", tl: "Hanggang sa petsang ito ang mga presyo:" },
  seat: { en: "A seat is yours only after you pay and we send the new ticket.", es: "El asiento es suyo solo cuando paga y le enviamos el nuevo boleto.", fr: "La place est à vous seulement après le paiement et l'envoi du nouveau billet.", pt: "O lugar só é seu depois do pagamento e do envio da nova passagem.", tl: "Sa inyo lang ang upuan kapag bayad na at naipadala na namin ang bagong ticket." },
  choose: { en: "Choose a date here:", es: "Elija una fecha aquí:", fr: "Choisissez une date ici :", pt: "Escolha uma data aqui:", tl: "Pumili ng petsa rito:" },
  pick: { en: "Choose this date", es: "Elegir esta fecha", fr: "Choisir cette date", pt: "Escolher esta data", tl: "Piliin ang petsang ito" },
  picked: { en: "You chose this date", es: "Eligió esta fecha", fr: "Vous avez choisi cette date", pt: "Escolheu esta data", tl: "Ito ang pinili ninyong petsa" },
  thanks: { en: "Thank you. The agency has your answer and will contact you about payment.", es: "Gracias. La agencia ya tiene su respuesta y le hablará del pago.", fr: "Merci. L'agence a votre réponse et vous contactera pour le paiement.", pt: "Obrigado. A agência já tem a sua resposta e vai falar consigo sobre o pagamento.", tl: "Salamat. Natanggap na ng ahensiya ang sagot ninyo at tatawag sila tungkol sa bayad." },
  other: { en: "None of these. Please call me", es: "Ninguna de estas. Llámenme, por favor", fr: "Aucune de ces dates. Appelez-moi, s'il vous plaît", pt: "Nenhuma destas. Liguem-me, por favor", tl: "Wala sa mga ito. Pakitawagan ako" },
  called: { en: "The agency knows that you want a call.", es: "La agencia sabe que quiere una llamada.", fr: "L'agence sait que vous attendez un appel.", pt: "A agência sabe que quer uma chamada.", tl: "Alam na ng ahensiya na gusto ninyong matawagan." },
  over: { en: "These prices have ended. Ask the agency for new ones.", es: "Estos precios ya vencieron. Pida precios nuevos a la agencia.", fr: "Ces prix ne sont plus valables. Demandez de nouveaux prix à l'agence.", pt: "Estes preços já terminaram. Peça novos preços à agência.", tl: "Tapos na ang mga presyong ito. Humingi ng bago sa ahensiya." },
  shut: { en: "The agency has already started on your new ticket. Call them if you want another date.", es: "La agencia ya está haciendo su nuevo boleto. Llámeles si quiere otra fecha.", fr: "L'agence prépare déjà votre nouveau billet. Appelez-la si vous voulez une autre date.", pt: "A agência já está a tratar da nova passagem. Ligue se quiser outra data.", tl: "Inaayos na ng ahensiya ang bagong ticket ninyo. Tawagan sila kung gusto ninyo ng ibang petsa." },
  credit: { en: "Nothing to pay. Left over:", es: "Nada que pagar. Queda a favor:", fr: "Rien à payer. Reste en votre faveur :", pt: "Nada a pagar. Fica a seu favor:", tl: "Walang babayaran. Matitira:" },
  from: { en: "From", es: "De", fr: "De", pt: "De", tl: "Mula sa" },
  lang: { en: "Language", es: "Idioma", fr: "Langue", pt: "Idioma", tl: "Wika" },
  skip: { en: "Skip to the dates", es: "Ir a las fechas", fr: "Aller aux dates", pt: "Ir para as datas", tl: "Pumunta sa mga petsa" },
} satisfies Record<string, Words>;
export const longDay = (d: Day, l: Lang) => new Intl.DateTimeFormat({ en: "en-GB", es: "es", fr: "fr", pt: "pt", tl: "fil" }[l], { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${d}T00:00:00Z`));
export const priceLine = (o: Offer, cur: string, l: Lang) => (o.credit ? `${words.credit[l]} ${show(o.credit, cur)}` : show(o.total, cur));

/** The message the agent pastes into WhatsApp or an e-mail. */
export function message(q: Quote, agency: string, link: string | null, l: Lang = q.lang) {
  const w = (k: keyof typeof words) => words[k][l], days = (o: { out: Day; back: Day | null }) => `${w("out")}: ${longDay(o.out, l)}${o.back ? `\n${w("back")}: ${longDay(o.back, l)}` : ""}`;
  return [
    `${agency}\n${w("title")}, ${q.route}`, w("hello"),
    ...q.offers.map((o, i) => `${i + 1}. ${days(o)}\n${priceLine(o, q.currency, l)}${q.people > 1 && !o.credit ? ` ${w("all")}` : ""}`),
    ...(q.not.length ? [`${w("not")}\n${q.not.map((o) => `- ${longDay(o.back ?? o.out, l)}`).join("\n")}`] : []),
    `${w("includes")} ${w("until")} ${longDay(q.until, l)}. ${w("seat")}`, ...(link ? [`${w("choose")}\n${link}`] : []),
  ].join("\n\n");
}
