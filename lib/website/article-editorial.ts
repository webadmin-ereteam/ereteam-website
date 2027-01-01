import { articleText, articleVersion, detectArticleLanguage, type WebsiteArticle } from "./article-model";
import { articleRedirects, financeArticle } from "./planning";
import { turkishArticleCopy } from "./turkish-article-copy";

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

// These five December posts keep their canonical slugs across RSS revisions.
// Edit only the reviewed wording, leaving later source corrections in place.
const decemberEdits = new Map<string, (text: string) => string>([
  ["financial-data-reconciliation-automation-nasil-kurulur", text => text
    .replace(/Financial data reconciliation automation nasıl kurulur\?/gi, "Finansal Veri Mutabakatı Nasıl Otomatikleştirilir?")
    .replace(/Financial data reconciliation automation için gerekli veri temeli/gi, "Finansal mutabakatı otomatikleştirmek için hangi veriler gerekir?")
    .replace(/Financial data reconciliation automation/gi, "Finansal veri mutabakatı otomasyonu")
    .replace(", bu farkları yalnızca daha hızlı eşleştirmek için değil; hangi verinin neden farklılaştığını, kimin incelemesi gerektiğini ve finansal rapora hangi kaynağın gireceğini görünür kılmak için kurulmalıdır.", " kayıtları hızlıca eşleştirmeli, farkın nedenini, kimlerin inceleme yapması gerektiğini ve finansal raporda hangi kaynağın kullanılacağını göstermelidir.")
    .replace(/FP(?:&amp;|&)A süreçleri/g, "finansal planlama ve analiz süreçleri")
    .replace(/FP(?:&amp;|&)A ekipleri/g, "Finansal planlama ve analiz ekipleri")
    .replace(/standardizasyon/g, "standartlaştırma")],
  ["best-data-lineage-tools-icin-secim-kriterleri", text => text
    .replace(/Best data lineage tools İçin Seçim Kriterleri/gi, "Veri Soy Ağacı Araçları Nasıl Seçilir?")
    .replace(/Best data lineage tools neyi çözmelidir\?/gi, "Veri Soy Ağacı Araçları Hangi Sorunları Çözmeli?")
    .replace(/Best data lineage tools/gi, "Veri soy ağacı araçları")
    .replace(" arayışının gerçek nedeni budur: daha fazla metadata toplamak değil, veriyle ilgili bir soruyu operasyonel olarak yanıtlayabilmektir.", " ekiplerin bu soruları yanıtlamak için ihtiyaç duyduğu bilgileri bir araya getirir.")
    .replace(/\bmetadata\b/gi, "üst veri")
    .replace(/\blakehouse\b/gi, "veri gölü ve veri ambarını birleştiren mimariler")
    .replace("Bir demo sırasında", "Ürün tanıtımında")
    .replace("iş zekası", "iş zekâsı")],
  ["golden-record-nedir-kurumsal-veri-rehberi", text => text
    .replace(/Golden record nedir\? Kurumsal Veri Rehberi/gi, "Altın Kayıt Nedir? Kurumsal Veri Rehberi")
    .replace(/Golden record['’]un/gi, "Altın kaydın")
    .replace(/golden record['’]a/gi, "altın kayda")
    .replace(/golden record['’]u/gi, "altın kaydı")
    .replace("golden record yalnızca", "altın kayıt oluşturmak yalnızca")
    .replace("Golden record verisinin", "Altın kaydın")
    .replace(/golden record/gi, term => term.startsWith("G") ? "Altın kayıt" : "altın kayıt")
    .replace("sağkalım veya öncelik kurallarıdır", "çelişen değerlerden hangisinin korunacağını belirleyen öncelik kurallarıdır")
    .replace("standardize etme", "standartlaştırma")],
  ["pharmaceutical-product-mapping-guide-nasil-kurulur", text => text
    .replace(/Pharmaceutical product mapping guide nasıl kurulur\?/gi, "İlaç Sektöründe Ürün Verileri Nasıl Eşleştirilir?")
    .replace(/Pharmaceutical product mapping guide: Doğru kapsamı belirlemek/gi, "İlaç verilerini eşleştirirken kapsam nasıl belirlenir?")
    .replace(/pharmaceutical product mapping guide/gi, "ürün eşleştirme rehberi")
    .replace("basit metin standardizasyonuyla", "metni standartlaştırarak")
    .replace("Standardizasyon katmanı", "Standartlaştırma katmanı")
    .replace("ürün ve müşteri verisi eşleme ile standardizasyonu destekleyen yetenekler", "ürün ve müşteri verilerinin eşleştirilmesini ve standartlaştırılmasını destekleyen araçlar")],
  ["best-ai-governance-frameworks-nasil-secilir", text => text
    .replace(/Best AI governance frameworks nasıl seçilir\?/gi, "Yapay Zekâ Yönetişim Çerçevesi Nasıl Seçilir?")
    .replace(/Best AI governance frameworks: Tek Bir Kazanan Yok/gi, "Yapay Zekâ Yönetişiminde Her Kuruma Uyan Tek Bir Çerçeve Yok")
    .replace(/Best AI governance frameworks/gi, "Kurumunuza uygun bir yapay zekâ yönetişim çerçevesi")
    .replace(" arayışının asıl konusu tek bir standart seçmek değil, yapay zekayı iş süreçlerinde denetlenebilir ve yönetilebilir hale getirecek çalışma modelini kurmaktır.", " seçerken yapay zekânın iş süreçlerinde nasıl denetleneceğini ve yönetileceğini belirleyin.")
    .replace(/NIST AI Risk Management Framework/g, "NIST Yapay Zekâ Risk Yönetimi Çerçevesi (NIST AI RMF)")
    .replace(/rolling forecast/gi, "kayan tahmin")
    .replace("insan eskalasyonu", "gerektiğinde kararın yetkili kişiye aktarılması")
    .replace(/zeka/g, "zekâ").replace(/Zeka/g, "Zekâ")],
]);

function editTextNodes(content: string, edit: (text: string) => string) {
  // Only edit visible text in the sanitized source, never URLs or attributes.
  return content.replace(/<[^>]*>|[^<]+/g, part => part.startsWith("<") ? part : edit(part));
}

// Reuse only reviewed public copy. A new feed can carry different aliases,
// attribution or timestamps even when all visible text remains identical.
type Copy = Pick<WebsiteArticle, "title" | "excerpt" | "content" | "plainContent">;
const reviewed = new Map<string, { source: Copy; copy: Copy; editedAt: string }>();

function applyCopy(article: WebsiteArticle, copy: Copy, editedAt: string): WebsiteArticle {
  return {
    ...article, ...copy,
    modifiedAt: article.modifiedAt && article.modifiedAt > editedAt ? article.modifiedAt : editedAt,
    shareVersion: articleVersion(copy.title, copy.excerpt, copy.content, article.image, article.publishedAt),
  };
}

function localizeTurkishArticle(article: WebsiteArticle): WebsiteArticle {
  if (article.language !== "tr") return article;
  const cached = reviewed.get(article.slug);
  if (cached && cached.source.content === article.content && cached.source.plainContent === article.plainContent
    && cached.source.title === article.title && cached.source.excerpt === article.excerpt) {
    return applyCopy(article, cached.copy, cached.editedAt);
  }
  const edit = decemberEdits.get(article.slug);
  const operationalPlanning = article.slug === "operational-driver-based-planning-nasil-kurulur"
    && article.title === "Operational Driver Based Planning Nasıl Kurulur?";
  const previousTitle = edit ? edit(article.title) : operationalPlanning
    ? "Operasyonel Etkenlere Dayalı Planlama Nasıl Kurulur?"
    : turkishTitles.get(article.title) ?? article.title;
  const previousExcerpt = edit ? edit(article.excerpt.replace(/ Financial data reconciliation$/i, "")) : article.excerpt;
  const previousContent = edit
    ? editTextNodes(article.content, edit)
    : article.content.replace(/<(h[23])>([^<]+)<\/\1>/g, (original, tag, text) => {
      const replacement = turkishSubheadings.get(text);
      return replacement ? `<${tag}>${replacement}</${tag}>` : original;
    });
  const review = turkishArticleCopy.get(article.slug);
  const title = review?.title?.[0] === previousTitle ? review.title[1] : previousTitle;
  const excerpt = review?.excerpt[0] === previousExcerpt ? review.excerpt[1] : previousExcerpt;
  const content = review ? editTextNodes(previousContent, part =>
    review.text.reduce((text, [from, to]) => text.replaceAll(from, () => to), part)) : previousContent;
  if (title === article.title && excerpt === article.excerpt && content === article.content) return article;
  const revised = title !== previousTitle || excerpt !== previousExcerpt || content !== previousContent;
  const editedAt = revised ? "2027-01-01T19:41:00.000Z"
    : edit ? "2026-12-28T07:38:00.000Z"
    : operationalPlanning ? "2026-12-23T19:04:00.000Z" : "2026-12-22T13:19:00.000Z";
  const plainContent = content === article.content ? article.plainContent : articleText(content);
  const copy = { title, excerpt, content, plainContent };
  if (article.content.length + article.plainContent.length < 64_000) {
    const source = { title: article.title, excerpt: article.excerpt, content: article.content, plainContent: article.plainContent };
    reviewed.set(article.slug, { source, copy, editedAt });
    if (reviewed.size > 32) reviewed.delete(reviewed.keys().next().value!);
  }
  return applyCopy(article, copy, editedAt);
}

export function publicArticles(articles: WebsiteArticle[]) {
  return articles.map((a) => ({ ...a, language: a.language || detectArticleLanguage(a.plainContent) })).filter((a) => !articleRedirects[a.slug]).map(localizeTurkishArticle).map((a) => {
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
