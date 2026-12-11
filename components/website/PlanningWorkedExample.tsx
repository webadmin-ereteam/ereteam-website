import { planningExample } from "@/lib/website/planning-examples";
import type { SiteLocale } from "@/lib/website/locales";

export default function PlanningWorkedExample({ path, locale }: { path: string; locale: SiteLocale }) {
  const example = planningExample(path, locale);
  if (!example) return null;
  const tr = locale === "tr";
  return <section id="worked-example" aria-labelledby="worked-example-title" className="mb-12 scroll-mt-28 border-y border-brand-dark/15 py-8">
    <p className="site-kicker">{tr ? "Adım adım uygulama" : "Work through an example"}</p>
    <h2 id="worked-example-title" className="mt-4 text-2xl font-semibold tracking-tight text-brand-dark sm:text-3xl">{example.title}</h2>
    <p className="mt-5 text-base leading-8 text-text-body">{example.intro}</p>
    <p className="mb-3 mt-6 text-xs text-text-muted sm:hidden">{tr ? "Tablonun tamamı için yatay kaydırın →" : "Swipe horizontally to see the full table →"}</p>
    <div role="region" aria-label={tr ? "Temsili hesaplama tablosu" : "Illustrative calculation table"} tabIndex={0} className="mt-6 max-w-full overflow-x-auto border border-brand-dark/20 bg-white focus-visible:outline-2 focus-visible:outline-offset-4">
      <table className="w-full min-w-[540px] border-collapse text-left text-sm leading-6 text-brand-dark">
        <caption className="sr-only">{example.title}</caption>
        <thead className="bg-[#f0ece3]"><tr>{example.columns.map((column) => <th key={column} scope="col" className="border-b border-brand-dark/20 px-4 py-4 font-semibold">{column}</th>)}</tr></thead>
        <tbody>{example.rows.map((row) => <tr key={row[0]} className="border-b border-brand-dark/10 last:border-b-0"><th scope="row" className="px-4 py-4 font-medium">{row[0]}</th>{row.slice(1).map((cell, index) => <td key={index} className="px-4 py-4 tabular-nums">{cell}</td>)}</tr>)}</tbody>
      </table>
    </div>
    <p className="mt-5 border-l-2 border-[#8A4D25] pl-4 text-sm leading-7 text-text-muted">{example.note}</p>
    <h3 className="mt-8 text-xl font-semibold text-brand-dark">{example.checklistTitle}</h3>
    <ul className="mt-4 list-disc space-y-3 pl-5 text-base leading-7 text-text-body">{example.checks.map((check) => <li key={check}>{check}</li>)}</ul>
  </section>;
}
