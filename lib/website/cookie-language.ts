// The current CookieYes configuration only supplies English. Localize the
// displayed copy without replacing controls, consent state, handlers or IDs.
const labels: Record<string, string> = {
  "We value your privacy": "Gizliliğinize önem veriyoruz",
  "Consent Preferences": "Çerez tercihleri", "Customise Consent Preferences": "Çerez tercihlerinizi düzenleyin",
  "Cookie Policy": "Çerez politikası", "Customise": "Özelleştir", "Close": "Kapat",
  "Accept All": "Tümünü kabul et", "Reject All": "Tümünü reddet", "Save My Preferences": "Tercihlerimi kaydet",
  "Show more": "Daha fazla göster", "Show less": "Daha az göster", "Always Active": "Her zaman etkin",
  "Necessary": "Zorunlu", "Functional": "İşlevsel", "Analytics": "Analiz", "Performance": "Performans",
  "Advertisement": "Reklam", "Uncategorised": "Sınıflandırılmamış", "Cookie": "Çerez", "Duration": "Süre",
  "Description": "Açıklama", "No cookies to display.": "Gösterilecek çerez yok.",
  "Never Expires": "Süresiz", "session": "Oturum boyunca", "past": "Süresi dolmuş",
  "Description is currently not available.": "Açıklama henüz mevcut değil.",
  "Please accept cookies to access this content": "Bu içeriğe erişmek için çerezlere izin verin.",
  "Visit CookieYes website": "CookieYes sitesini ziyaret et",
};

// Match only known English phrases in CookieYes containers. Leave new
// categories, vendor branding and unsupported languages under provider control.
const paragraphs: [string, string][] = [
  ["We use cookies to enhance", "Gezinme deneyiminizi iyileştirmek, kişiselleştirilmiş reklam veya içerik sunmak ve site trafiğini analiz etmek için çerezler kullanıyoruz. “Tümünü kabul et” seçeneğiyle bu kullanıma izin verirsiniz."],
  ["We use cookies to help you navigate", "Sitede gezinmenizi kolaylaştırmak ve bazı işlevleri sunmak için çerezler kullanıyoruz. Her kategorinin ayrıntılarını aşağıda bulabilirsiniz."],
  ["The cookies that are categorised", "Zorunlu çerezler, sitenin temel işlevleri için gerekli olduğundan tarayıcınızda saklanır."],
  ["We also use third-party cookies", "Site kullanımını analiz etmek, tercihlerinizi hatırlamak ve size uygun içerik ve reklamlar sunmak için üçüncü taraf çerezleri de kullanıyoruz. Bu çerezler yalnızca önceden izin verdiğinizde tarayıcınızda saklanır."],
  ["You can choose to enable", "Bu çerezlerin bir kısmını veya tümünü açabilir ya da kapatabilirsiniz. Bazı çerezleri kapatmak gezinme deneyiminizi etkileyebilir."],
  ["Necessary cookies are required", "Zorunlu çerezler, güvenli giriş ve izin tercihlerinin ayarlanması gibi temel işlevleri sağlar. Kişisel kimlik bilgisi saklamaz."],
  ["Functional cookies help", "İşlevsel çerezler sosyal medyada paylaşım, geri bildirim ve diğer üçüncü taraf hizmetlerini destekler."],
  ["Analytical cookies are used", "Analiz çerezleri, ziyaretçilerin siteyle etkileşimini anlamamıza yardımcı olur. Ziyaretçi sayısı, hemen çıkma oranı ve trafik kaynağı gibi ölçümler sağlar."],
  ["Performance cookies are used", "Performans çerezleri, ziyaretçi deneyimini iyileştirmek için sitenin performans göstergelerini analiz eder."],
  ["Advertisement cookies are used", "Reklam çerezleri, ziyaret ettiğiniz sayfalara göre reklamları kişiselleştirmek ve kampanyaların etkisini ölçmek için kullanılır."],
  ["Other uncategorised cookies", "İncelenmekte olan ve henüz bir kategoriye atanmamış çerezlerdir."],
  ["WordPress sets this cookie", "WordPress, tarayıcının emojileri doğru gösterip göstermediğini belirlemek için bu çerezi kullanır."],
  ["CookieYes sets this cookie", "CookieYes, sonraki ziyaretlerinizde çerez tercihlerinizi hatırlamak için bu çerezi kullanır."],
  ["YouTube sets this cookie to store", "YouTube, bu alan adındaki çerez tercihlerinizi saklar."],
  ["This cookie is set by web application", "ASP.NET MVC uygulamasının yetkisiz istekleri önlemek için kullandığı çerezdir."],
  ["A cookie set by YouTube", "YouTube, bant genişliğini ölçerek hangi oynatıcı arayüzünün gösterileceğini belirler."],
  ["The cookie ytidb::", "YouTube, kullanıcının son tıkladığı arama sonucunu saklar."],
  ["YSC cookie is set", "YouTube, sitedeki gömülü videoların izlenme sayısını takip eder."],
  ["Microsoft Clarity cookie", "Microsoft Clarity, Microsoft alan adları arasında MUID tanımlayıcısını eşler."],
  ["This cookie, set by Bing", "Bing bu çerezi analiz amacıyla kullanıcı bilgisi toplamak için kullanır."],
  ["Used by Microsoft Advertising", "Microsoft Advertising, ziyaretçileri ayırt etmek için benzersiz bir tanımlayıcı kullanır."],
  ["Google Tag Manager sets", "Google Tag Manager, reklamların verimliliğini ölçmek için bu çerezi kullanır."],
  ["doubleclick.net sets", "DoubleClick, tarayıcının çerezleri destekleyip desteklemediğini kontrol eder."],
  ["YouTube sets this cookie to manage", "YouTube bu çerezle özelliklerin sunumunu ve deneylerini yönetir."],
  ["Bing sets this cookie", "Bing, Microsoft sitelerinde tarayıcıları tanımak için bu çerezi kullanır."],
  ["The ANONCHK cookie", "Bing, oturum kimliğini saklar ve reklam tıklamalarını doğrular."],
  ["YouTube cookie used to protect", "YouTube bu çerezi hesap güvenliği ve giriş sırasında dolandırıcılığı önlemek için kullanır."],
];

export function cookieText(value: string) {
  const text = value.trim().replace(/\s+/g, " ");
  if (Object.hasOwn(labels, text)) return labels[text];
  const toggle = /^(Enable|Disable) (.+)$/.exec(text);
  if (toggle && Object.hasOwn(labels, toggle[2])) return `${labels[toggle[2]]} çerezlerini ${toggle[1] === "Enable" ? "aç" : "kapat"}`;
  const units: Record<string, string> = { year: "yıl", month: "ay", day: "gün", hour: "saat", minute: "dakika" };
  if (/^(?:\d+ (?:year|month|day|hour|minute)s?\s*)+$/.test(text)) {
    return text.replace(/(year|month|day|hour|minute)s?/g, (_, unit) => units[unit]);
  }
  return paragraphs.find(([prefix]) => text.startsWith(prefix))?.[1];
}

export function translateCookieBanner() {
  const selector = ".cky-consent-container, .cky-modal, .cky-btn-revisit-wrapper";
  const original = new Map<Text, string>();
  const attrs = new Map<Element, Map<string, string>>();
  function update() {
    for (const root of document.querySelectorAll(selector)) {
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      while (walker.nextNode()) {
        const node = walker.currentNode as Text;
        if (node.parentElement?.closest("script, style, svg")) continue;
        const translated = cookieText(node.data);
        if (translated && translated !== node.data.trim()) {
          original.set(node, node.data);
          node.data = node.data.replace(node.data.trim(), translated);
        }
      }
      for (const element of [root, ...root.querySelectorAll("[aria-label],[title],[alt]")]) {
        for (const name of ["aria-label", "title", "alt"]) {
          const value = element.getAttribute(name);
          if (!value) continue;
          const translated = cookieText(value);
          if (!translated || translated === value) continue;
          const saved = attrs.get(element) ?? new Map();
          saved.set(name, value);
          attrs.set(element, saved);
          element.setAttribute(name, translated);
        }
      }
    }
  }
  const observer = new MutationObserver(changes => {
    if (changes.some(c => (c.target instanceof Element ? c.target : c.target.parentElement)?.closest(selector) ||
      Array.from(c.addedNodes).some(n => n instanceof Element && (n.matches(selector) || n.querySelector(selector))))) update();
  });
  observer.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ["aria-label", "title"] });
  update();
  return () => {
    observer.disconnect();
    original.forEach((text, node) => { if (node.isConnected && node.data.trim() === cookieText(text)) node.data = text; });
    attrs.forEach((map, node) => map.forEach((value, name) => {
      if (node.isConnected && node.getAttribute(name) === cookieText(value)) node.setAttribute(name, value);
    }));
  };
}
