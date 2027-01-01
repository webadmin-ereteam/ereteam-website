type Edit = readonly [source: string, replacement: string];
type Review = {
  title?: Edit;
  excerpt: Edit;
  text: Edit[];
};

// Only apply these corrections to the reviewed publications and source wording.
const forecast: Edit = ["rolling forecast", "kayan tahmin"];
export const turkishArticleCopy = new Map<string, Review>([
  ["kuzey-amerika-tm1-danismanligi-nasil-secilir", {
    excerpt: [
      "Kuzey Amerika TM1 danışmanlığı, yalnızca bir yazılım geliştirme hizmeti değildir. CFO ve FP&A liderleri için asıl soru, IBM Planning Analytics with TM1",
      "Kuzey Amerika’da TM1 danışmanlığı seçerken planlama modelini, veri kaynaklarını, sorumlulukları ve kabul ölçütlerini birlikte değerlendirin.",
    ],
    text: [
      ["IBM Planning Analytics with TM1 platformunun", "TM1 tabanlı IBM Planning Analytics platformunun"],
      ["Benzer biçimde, rolling forecast ihtiyacı sadece daha sık veri girişi anlamına gelmez.", "Benzer biçimde, kayan tahmin yapmak için yalnızca daha sık veri girmek yetmez."],
    ],
  }],
  ["best-basel-iii-reporting-tools-secim-rehberi", {
    title: ["Best Basel III Reporting Tools Seçim Rehberi", "Basel III Raporlama Araçları Nasıl Seçilir?"],
    excerpt: [
      "Basel III raporlamasında araç seçimi, bir yazılım kataloğundan özellik karşılaştırmaktan daha fazlasıdır. Sermaye yeterliliği, likidite ve kaldıraç oranı",
      "Basel III raporlama araçlarını karşılaştırırken veri kaynaklarını, hesaplama kurallarını, izlenebilirliği ve mutabakat sürecini nasıl değerlendirebilirsiniz?",
    ],
    text: [
      ["Best Basel III reporting tools nasıl değerlendirilir?", "Basel III raporlama araçları nasıl değerlendirilir?"],
      ["best Basel III reporting tools", "en uygun Basel III raporlama aracını"],
      ["Basel III raporlamasında araç seçimi, bir yazılım kataloğundan özellik karşılaştırmaktan daha fazlasıdır.", "Basel III raporlama aracı seçerken katalogdaki özellikleri karşılaştırmak yeterli olmaz."],
      ["Araç seçimi için yapılan demo, çoğu zaman ideal ve temiz bir veri seti üzerinde ilerler.", "Ürün tanıtımlarında çoğu zaman önceden temizlenmiş örnek veriler kullanılır."],
      ["bir ürün demosu istemek", "ürün tanıtımı istemek"],
    ],
  }],
  ["mdm-software-ne-zaman-is-degeri-yaratir", {
    title: ["MDM Software Ne Zaman İş Değeri Yaratır?", "Ana Veri Yönetimi (MDM) Yazılımı Ne Zaman Değer Yaratır?"],
    excerpt: [
      "Bir finans yöneticisi müşteri, ürün veya kuruluş verisine güvenemediğinde, sorun yalnızca rapor formatı değildir. Aynı müşterinin farklı kaynaklarda farklı",
      "Ana veri yönetimi yazılımının müşteri, ürün ve kuruluş kayıtlarını tutarlı hâle getirmesi için kapsamı ve veri sahipliğini nasıl belirlemelisiniz?",
    ],
    text: [
      ["MDM software'ın amacı", "Ana veri yönetimi yazılımının amacı"],
      ["MDM software hangi iş sorununu çözer?", "Ana veri yönetimi yazılımı hangi iş sorununu çözer?"],
      ["MDM software bu süreci", "MDM yazılımı bu süreci"],
      ["MDM software her veri sorununu çözmez.", "MDM yazılımı her veri sorununu çözmez."],
      ["MDM software", "Ana veri yönetimi (MDM) yazılımı"],
      ["Kurumsal veri ortamlarında master data management (ana veri yönetimi),", "Kurumlarda ana veri yönetimi,"],
      forecast,
    ],
  }],
  ["driver-based-budgeting-systems-nasil-calisir", {
    title: ["Driver-Based Budgeting Systems Nasıl Çalışır?", "Sürücü Bazlı Bütçeleme Sistemleri Nasıl Çalışır?"],
    excerpt: [
      "Bir üretim tesisinde satış hedefi değiştiğinde, bütçenin yalnızca gelir satırının güncellenmesi yeterli değildir. Üretim hacmi, vardiya planı, malzeme",
      "Sürücü bazlı bütçeleme, satış hedefleri değiştiğinde üretim hacminin, vardiya planının ve nakit ihtiyacının nasıl etkileneceğini gösterir.",
    ],
    text: [
      ["Driver-Based Budgeting Systems Ne Sağlar?", "Sürücü Bazlı Bütçeleme Sistemleri Ne Sağlar?"],
      ["Driver-based budgeting systems", "Sürücü bazlı bütçeleme sistemleri"],
      ["finance ekibinin", "finans ekibinin"],
      ["İş kuralının doğrulanması yine finance, veri sahipleri ve ilgili operasyon ekiplerinin ortak sorumluluğudur.", "İş kuralını doğrulama sorumluluğunu finans ekibi, veri sahipleri ve ilgili operasyon ekipleri paylaşır."],
      forecast,
    ],
  }],
  ["operational-driver-based-planning-nasil-kurulur", {
    excerpt: [
      "Bir satış bütçesi yalnızca geçen yılın rakamına büyüme oranı eklenerek hazırlanıyorsa, yönetim ekipleri çoğu zaman plan değil, varsayım tablosu yönetir.",
      "Satış adedi, fiyat ve kapasite gibi operasyonel etkenleri finansal sonuçlarla ilişkilendirerek plandaki değişimlerin nedenlerini izleyin.",
    ],
    text: [
      ["Operational driver based planning", "Operasyonel etkenlere dayalı planlama"],
      [", finansal sonuçları onları oluşturan operasyonel etkenlerle ilişkilendirir: satış adedi, fiyat, müşteri kaybı, üretim kapasitesi, çalışan sayısı, doluluk oranı, sevkiyat hacmi veya tahsilat günü gibi.", ", satış adedi, fiyat, müşteri kaybı, üretim kapasitesi, çalışan sayısı, doluluk oranı, sevkiyat hacmi ve tahsilat süresi gibi değişkenlerin finansal sonuçları nasıl etkilediğini gösterir."],
      ["Yine de her planlama süreci driver tabanlı olmamalıdır.", "Yine de her planlama sürecini operasyonel etkenlere dayandırmak gerekmez."],
      ["Driver tabanlı modelde", "Etkenlere dayalı bir modelde"],
      ["Her hesap için driver oluşturmak model kalitesini değil, karmaşıklığını artırır.", "Her hesap için ayrı bir etken tanımlamak modelin kalitesini artırmadan yapısını karmaşıklaştırır."],
      ["Driver tabanlı planlama", "Etkenlere dayalı planlama"],
      ["Rolling forecast için", "Kayan tahmin için"],
      forecast,
    ],
  }],
  ["ai-governance-trends-ve-kurumsal-kontrol", {
    excerpt: [
      "Bir yapay zeka modelinin doğru yanıt üretmesi, onu kurumsal kullanım için hazır hale getirmez. Modelin hangi veriye dayandığı, sonucu kimin sahiplendiği,",
      "Yapay zekâ yönetişiminde veri kalitesi, kararların izlenebilirliği ve insan denetimi kurumların önceliklerini nasıl değiştiriyor?",
    ],
    text: [
      ["AI governance trends, bu nedenle yalnızca politika belgelerinin değil, veri, süreç ve karar kontrollerinin çalışma biçimini değiştiriyor.", "Bu nedenle yapay zekâ yönetişimindeki eğilimler hem kurum politikalarını hem de verilerin, süreçlerin ve kararların nasıl denetlendiğini değiştiriyor."],
      ["AI yönetişiminin", "yapay zekâ yönetişiminin"],
      ["AI politikası", "yapay zekâ politikası"],
      ["yapay zeka", "yapay zekâ"],
      ["Yapay zeka", "Yapay zekâ"],
    ],
  }],
  ["urun-verilerini-standardize-etme-kilavuzu", {
    excerpt: [
      "Bir ürün, ERP sisteminde bir kod, e-ticaret platformunda başka bir açıklama, veri ambarında ise farklı bir kategoriyle yer alıyorsa sorun yalnızca veri",
      "ERP, e-ticaret ve veri ambarındaki ürün kayıtlarını ortak tanımlar, eşleştirme kuralları ve düzenli kalite kontrolleriyle standartlaştırın.",
    ],
    text: [
      ["How to standardize product data", "Ürün verilerini standartlaştırmak"],
      [" sorusunun pratik yanıtı, alanları temizlemekten daha kapsamlıdır: ortak anlam, açık kurallar, izlenebilir dönüşümler ve kalıcı sahiplik gerektirir.", " için alanları temizlemek yetmez. Ekipler ortak tanımlarda uzlaşmalı, kuralları açıkça belirlemeli, dönüşümleri izleyebilmeli ve veriden kimin sorumlu olduğunu bilmelidir."],
      ["Ürün verisinin standardizasyonu", "Ürün verilerini standartlaştırmak"],
      ["Standardizasyon projesi", "Standartlaştırma projesi"],
      ["Standardizasyon kurallarını açık ve test edilebilir yazın", "Standartlaştırma kurallarını açıkça yazın ve sınanabilir hâle getirin"],
      ["normalize edilebilir", "tek biçime getirilebilir"],
      ["Ürün verisi standardizasyonu, düzenli kalite kontrolü ile işletilen bir süreç olmalıdır.", "Ürün verilerini standartlaştırırken düzenli kalite kontrolleri yapın."],
      ["standardize edilmiş", "standartlaştırılmış"],
      ["standardizasyon odaklı", "standartlaştırma odaklı"],
      ["Ürün verisini standardize etmek", "Ürün verisini standartlaştırmak"],
      ["forecast döngüsünde", "tahmin döneminde"],
      forecast,
    ],
  }],
  ["onde-gelen-regulasyon-raporlama-platformlari", {
    excerpt: [
      "Bir finans kuruluşu, ilaç üreticisi veya telekom şirketi için leading regulatory reporting platforms seçimi, yalnızca bir raporlama arayüzü seçmek değildir.",
      "Düzenleyici kurumlara raporlama için platform seçerken verinin nasıl toplandığını, doğrulandığını, onaylandığını ve yeniden üretildiğini inceleyin.",
    ],
    text: [
      ["leading regulatory reporting platforms", "önde gelen düzenleyici raporlama platformlarını"],
      [" seçimi, yalnızca bir raporlama arayüzü seçmek değildir.", " karşılaştırırken yalnızca raporlama arayüzüne bakmak yeterli olmaz."],
      ["IBM Planning Analytics with TM1", "TM1 tabanlı IBM Planning Analytics"],
      ["ürün demolarının", "ürün tanıtımlarının"],
      ["platform demosundan", "platform tanıtımından"],
      ["demo senaryosu", "tanıtımda kullanılan senaryo"],
      ["ürün demosu", "ürün tanıtımı"],
      forecast,
    ],
  }],
  ["financial-planning-neden-guvenilir-veriye-baglidir", {
    excerpt: [
      "Bir finans direktörü bütçe versiyonlarının neden birbirini tutmadığını sorguladığında, sorun çoğu zaman modelin içinde değil, modele giren veridedir. Financial",
      "Bütçe sürümleri arasındaki farkların kaynağını bulmak için finansal planlamada kullanılan verilerin doğruluğunu, zamanlamasını ve sahipliğini inceleyin.",
    ],
    text: [
      ["Financial planning", "Finansal planlama"],
      forecast,
    ],
  }],
  ["master-data-management-neden-projelerde-zorlasir", {
    excerpt: [
      "Bir şirketin finans ekibi müşteriyi tek bir ticari hesap olarak görürken, satış sistemi aynı müşteriyi birden fazla kayıtla tanıyorsa sorun yalnızca veri",
      "Finans ve satış ekipleri aynı müşteriyi farklı biçimlerde tanımladığında ne olur? Ana veri yönetiminde kapsam, sorumluluk ve kalite ölçütlerini inceleyin.",
    ],
    text: [
      ["Master data management bir defalık standardizasyon işi değildir.", "Ana veri yönetimi, kayıtları bir kez standartlaştırmakla bitmez."],
      ["Master data management", "Ana veri yönetimi"],
      ["master data management", "ana veri yönetimi"],
    ],
  }],
  ["how-to-consolidate-financial-statements-rehberi", {
    excerpt: [
      "Grup kapanışında en zor sorun çoğu zaman hesaplama değildir. Aynı ekonomik olayı farklı şirketlerin farklı hesap planları, para birimleri, takvimleri ve veri",
      "Grup şirketlerinin finansal tablolarını konsolide ederken hesap planlarını, para birimlerini ve grup içi işlemleri nasıl uyumlu hâle getirebilirsiniz?",
    ],
    text: [
      ["How to consolidate financial statements", "Finansal tabloları konsolide etmek"],
      [" sorusunun güvenilir cevabı bu nedenle yalnızca tabloları bir araya getirmek değildir.", " için şirketlerin tablolarını yan yana getirmek yeterli olmaz."],
      ["intercompany işlem detayları", "grup içi işlemlerin ayrıntıları"],
      ["intercompany mutabakatı", "grup içi mutabakat"],
      ["açık intercompany fark sayısı", "grup içi işlemlerde henüz giderilmemiş farkların sayısı"],
      ["intercompany kurallarını", "grup içi işlem kurallarını"],
    ],
  }],
  ["finance-data-integration-guide-ile-dogru-baslangic", {
    excerpt: [
      "Aylık kapanış tamamlandığında finans ekibinin önündeki soru yalnızca sonuçların doğru olup olmadığı değildir. Asıl soru, bu sonuçların hangi kaynaklardan",
      "Aylık kapanış sonuçlarını kaynak verilerle ilişkilendirmek ve planla gerçekleşen sonuçlar arasındaki farkları açıklamak için entegrasyonu nasıl kurmalısınız?",
    ],
    text: [
      ["finance data integration guide", "finansal veri entegrasyonu rehberi"],
      ["intercompany eliminasyon girdileri", "grup içi işlemlerin eliminasyonunda kullanılan veriler"],
      forecast,
    ],
  }],
  ["ai-data-quality-validation-nasil-uygulanir", {
    excerpt: [
      "Bir yönetim raporunda gelir toplamı beklenmedik biçimde değiştiğinde, sorun çoğu zaman rapor katmanında başlamaz. Kaynak sistemde geciken bir yükleme, değişen",
      "Yapay zekâ destekli veri kalitesi kontrolleri, geciken veri yüklemelerini, yinelenen kayıtları ve sıra dışı değişimleri nasıl ortaya çıkarır?",
    ],
    text: [
      ["Bir AI data quality validation uygulamasının", "Yapay zekâ destekli bir veri kalitesi doğrulama uygulamasının"],
      ["AI data quality validation", "Yapay zekâ destekli veri kalitesi doğrulaması"],
      ["null oranı", "boş değerlerin oranı"],
      forecast,
    ],
  }],
]);
