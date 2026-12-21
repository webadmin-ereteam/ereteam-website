import { detectArticleLanguage, type WebsiteArticle } from "./article-model";
import { articleRedirects, financeArticle } from "./planning";
export function publicArticles(articles: WebsiteArticle[]) {
  return articles.map((a) => ({ ...a, language: a.language || detectArticleLanguage(a.plainContent) })).filter((a) => !articleRedirects[a.slug]).map((a) => {
    const tr = a.language === "tr";
    const ibmComparison = a.slug === "ibm-planning-analytics-vs-anaplan-compared";
    const href = ibmComparison || /ibm|tm1|anaplan/i.test(a.title) ? "/services/financial-performance-intelligence#ibm-planning-analytics" : "/services/financial-performance-intelligence#budget-planning";
    const label = href.includes("#ibm-planning-analytics") ? "IBM Planning Analytics and TM1 consulting" : "enterprise budget planning and forecasting";
    // These additions belong to the canonical article even if Soro revises its headline.
    const supplement = ibmComparison
      ? '<h2>Test the choice against a real planning cycle</h2><p>Compare the platforms using the same source data, business rules and expected results. Include a forecast refresh, a headcount change and a reorganization. Record the work required to update dimensions, explain calculations and produce management reporting. Confirm current deployment, interface and licensing options with each vendor before making the decision.</p>'
      : a.slug === "how-to-reduce-budgeting-cycle-time-in-complex-enterprises"
        ? '<h2>Measure the work behind the calendar</h2><p>Track time spent collecting inputs, reconciling data, reviewing assumptions and producing reports separately. A shorter deadline does not remove those dependencies. Start with one planning stream, agree its input owners and reconciliation checks, and test a full budget cycle before expanding the scope.</p>' : "";
    if (!supplement && !financeArticle(a.title)) return a;
    if (tr) return { ...a, content: `${a.content}<section><h2>Planlama sürecinizi birlikte değerlendirelim</h2><p>Ereteam’in <a href="/tr/services/financial-performance-intelligence#budget-planning">kurumsal bütçe planlama</a> ve <a href="/tr/services/financial-performance-intelligence#ibm-planning-analytics">IBM Planning Analytics danışmanlığı</a> sayfalarında model, veri entegrasyonu ve uygulama kapsamını inceleyebilirsiniz.</p></section>` };
    return { ...a, content: `${a.content}${supplement}<section><h2>Connect this approach to your planning process</h2><p>Explore Ereteam’s <a href="${href}">${label}</a> to discuss model design, data integration, user testing and support for your planning cycle.</p><p>For Turkish resources, see <a href="/tr/services/financial-performance-intelligence#budget-planning" lang="tr">kurumsal bütçe planlama</a> and <a href="/tr/services/financial-performance-intelligence#ibm-planning-analytics" lang="tr">IBM Planning Analytics danışmanlığı</a>.</p></section>` };
  });
}
