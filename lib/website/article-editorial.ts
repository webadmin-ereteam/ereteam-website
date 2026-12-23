import { articleText, articleVersion, detectArticleLanguage, type WebsiteArticle } from "./article-model";
import { articleRedirects, financeArticle } from "./planning";

// Match only reviewed headings so future source edits and the archived originals stay intact.
const turkishTitles = new Map([
  ["AI Governance Trends ve Kurumsal Kontrol", "Yapay Zekâ Yönetişiminde Eğilimler ve Kurumsal Kontrol"],
  ["Ürün Verilerini Standardize Etme Kılavuzu", "Ürün Verilerini Standartlaştırma Kılavuzu"],
  ["Financial Planning Neden Güvenilir Veriye Bağlıdır?", "Finansal Planlama Neden Güvenilir Veriye Bağlıdır?"],
  ["Master Data Management Neden Projelerde Zorlaşır?", "Projelerde Ana Veri Yönetimi Neden Zorlaşır?"],
  ["How to Consolidate Financial Statements Rehberi", "Finansal Tabloları Konsolide Etme Rehberi"],
  ["Finance Data Integration Guide ile Doğru Başlangıç", "Finansal Veri Entegrasyonuna Başlangıç Rehberi"],
  ["AI Data Quality Validation Nasıl Uygulanır?", "Yapay Zekâ ile Veri Kalitesi Nasıl Doğrulanır?"],
]);
const turkishSubheadings = new Map([
  ["AI governance trends kurumsal öncelikleri nasıl değiştiriyor?", "Yapay zekâ yönetişimindeki eğilimler kurumsal öncelikleri nasıl değiştiriyor?"],
  ["Financial planning neden veri problemi haline gelir?", "Finansal planlama neden bir veri sorununa dönüşür?"],
  ["Master Data Management Neyi Çözmelidir?", "Ana Veri Yönetimi Hangi Sorunları Çözmelidir?"],
  ["How to consolidate financial statements: Temel iş akışı", "Finansal tabloların konsolidasyonunda temel adımlar"],
  ["1. Kaynak veriyi alın ve standardize edin", "1. Kaynak veriyi alın ve standartlaştırın"],
  ["Finance data integration guide: kapsamı karar sorusuyla belirleyin", "Finansal veri entegrasyonunun kapsamını alınacak karara göre belirleyin"],
  ["AI Data Quality Validation Hangi Sorunu Çözer?", "Yapay Zekâ Destekli Veri Kalitesi Doğrulaması Hangi Sorunu Çözer?"],
]);

function localizeHeadings(article: WebsiteArticle): WebsiteArticle {
  if (article.language !== "tr") return article;
  const operationalPlanning = article.slug === "operational-driver-based-planning-nasil-kurulur"
    && article.title === "Operational Driver Based Planning Nasıl Kurulur?";
  const title = operationalPlanning
    ? "Operasyonel Etkenlere Dayalı Planlama Nasıl Kurulur?"
    : turkishTitles.get(article.title) ?? article.title;
  const content = article.content.replace(/<(h[23])>([^<]+)<\/\1>/g, (original, tag, text) => {
    const replacement = turkishSubheadings.get(text);
    return replacement ? `<${tag}>${replacement}</${tag}>` : original;
  });
  if (title === article.title && content === article.content) return article;
  const editedAt = operationalPlanning ? "2026-12-23T19:04:00.000Z" : "2026-12-22T13:19:00.000Z";
  return {
    ...article, title, content,
    plainContent: content === article.content ? article.plainContent : articleText(content),
    modifiedAt: article.modifiedAt && article.modifiedAt > editedAt ? article.modifiedAt : editedAt,
    shareVersion: articleVersion(title, article.excerpt, content, article.image, article.publishedAt),
  };
}

export function publicArticles(articles: WebsiteArticle[]) {
  return articles.map((a) => ({ ...a, language: a.language || detectArticleLanguage(a.plainContent) })).filter((a) => !articleRedirects[a.slug]).map(localizeHeadings).map((a) => {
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
