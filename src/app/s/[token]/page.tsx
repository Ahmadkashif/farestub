import type { Metadata } from "next";
import { FamilyLang, FamilyPick } from "@/client/family";
import { type Day, weekday } from "@/engine/days";
import { htmlLang, type Lang, longDay, priceLine, words } from "@/engine/quote";
import { type ChangeRow, open, stale } from "@/product/book";
import { SiteHead } from "@/product/shell";
import { pageShare } from "@/server/page";
import { today } from "@/server/zone";

export const metadata: Metadata = { title: "Your new dates", robots: "noindex" };
/** The family's own page: the dates they were offered, in their language. No rule text, no steps, no office notes. */
export default async function Page({ params }: PageProps<"/s/[token]">) {
  const token = (await params).token, { row, workspaceName } = await pageShare<ChangeRow>("change", token), c = open(row), g: Lang = row.lang, t = (k: keyof typeof words) => words[k][g], q = c.quote, path = `/api/shared/${token}`;
  const locked = !["quoted", "chosen"].includes(row.status), over = !q || (!locked && (q.until < today({ id: row.workspace_id }) || stale(c)));
  const day = (label: string, d: Day) => <p><span className="quiet">{label}</span> <b>{longDay(d, g)}</b></p>, multi = q && q.people > 1;
  return (
    <div lang={htmlLang[g]}><a className="skip" href="#main">{t("skip")}</a><SiteHead quiet /><main id="main" tabIndex={-1}><div className="wrap app family">
      <FamilyLang path={path} lang={g} label={t("lang")} />
      <div><p className="lead">{t("from")} {workspaceName}</p><h1>{t("title")}</h1><p className="lead">{row.route}</p></div>
      {over && !locked ? <p className="flag">{t("over")}</p> : <>
        {locked && <p className="flag need">{t("shut")}</p>}
        {row.chosen === "call" && !locked ? <p role="status" className="flag good">{t("called")}</p> : row.chosen && !locked && <p role="status" className="flag good">{t("thanks")}</p>}
        <ul className="offers">{q!.offers.map((o) => { const mine = row.chosen === o.id; return (
          <li key={o.id} className={mine ? "mine" : ""} data-day={weekday(o.back ?? o.out)}><div>{day(t("out"), o.out)}{o.back && day(t("back"), o.back)}</div><p className="price num">{priceLine(o, q!.currency, g)}{multi && !o.credit && <small>{t("all")}</small>}</p>
            {mine ? <p className="picked">{t("picked")}</p> : !locked && <FamilyPick path={path} move={{ do: "choose", id: o.id }} primary label={`${t("pick")}: ${longDay(o.back ?? o.out, g)}`}>{t("pick")}</FamilyPick>}</li>); })}</ul>
        {q!.not.length > 0 && <div><p>{t("not")}</p><ul>{q!.not.map((o, i) => <li key={i}>{longDay(o.back ?? o.out, g)}</li>)}</ul></div>}
        <p>{t("includes")}</p>{!locked && <p>{t("until")} {longDay(q!.until, g)}. {t("seat")}</p>}
        {!locked && row.chosen !== "call" && <FamilyPick path={path} move={{ do: "call" }}>{t("other")}</FamilyPick>}</>}
    </div></main></div>
  );
}
