# Ereteam web platformu | Teknik inceleme

**24 Aralık 2026 · Web sitesi, Spark ve Presales**

Üç bölüm aynı uygulamada kaldı. Ortak altyapıyı ayırdım, erişim kontrollerini güçlendirdim ve kayıtların yarım kalabildiği işlemleri düzelttim. Sayfa tasarımına, içeriklere, fiyat ve gelir hesaplarına, anket akışına ve mevcut bağlantılara dokunmadım. Yeni bir veritabanı değişikliği gerekmiyor. Çalışmayı yerelde doğruladım. Canlı sürüm değişmedi.

## En önemli sonuçlar

| Konu | Önceki durum | Yapılan değişiklik |
| --- | --- | --- |
| Yetki ayrımı | Spark anahtarı, özellikle Presales’in ilk kurulumunda, Presales kontrolünden geçebiliyordu. | Her oturumun hangi ürüne ait olduğu doğrulanıyor. Mevcut geçerli Presales oturumları süreleri dolana kadar çalışıyor. |
| Yönetim ekranları | Bazı kontroller sayfanın önündeki ortak yönlendirmeye bağlıydı. | Spark raporu ve Presales yönetim sayfaları veriye erişmeden önce tekrar yetki kontrolü yapıyor. Şifre değişikliği eski Presales oturumlarını geçersiz kılıyor. |
| Giriş denemeleri | Presales başarısız girişleri sonradan sayıyordu. Eşzamanlı isteklerde limit aşılabiliyordu. | Her deneme şifre kontrolünden önce sayılıyor. On dakikalık dönemde altı deneme hakkı korunuyor. Sayaç çalışmıyorsa yeni giriş duruyor ve kullanıcıya geçici hata gösteriliyor. |
| Müşteri kayıtları | Şirket, süreç ve aşamalar ayrı kaydediliyordu. Bir hata ilk kayıtları geride bırakabiliyordu. | Veritabanı bu kayıtları tek seferde tamamlıyor veya geri alıyor. Aynı güvence şablon kopyalama için de geçerli. Drive yüklemeleri bu işlemin dışında. |
| Anket ve aşamalar | Bazı işlemlerde kaydın doğru müşteriye veya şablona ait olduğu denetlenmiyordu. | Bağlı kayıt ilişkisi doğrulanıyor. Taslak anket düzenlenirken gönderilmişse değişiklik geri alınıyor. |
| Dışarıdan logo yükleme | Site adresi kontrol edildikten sonra bağlantı başka bir adrese gidebiliyordu. Dosya boyutu belleğe alındıktan sonra anlaşılabiliyordu. | Her yönlendirmede hedef yeniden kontrol ediliyor. Bağlantı doğrulanan adreslerle sınırlandı. Boyut indirme sırasında ölçülüyor ve dosyanın başlangıç baytları kontrol ediliyor. |
| Formlar ve dış servisler | Bazı hatalar servis yanıtlarını kayda veya ekrana taşıyabiliyordu. | Sohbet hata kayıtları sadeleştirildi. Form ve sohbet isteklerine boyut sınırı eklendi. Özel API’lerde başka sitelerden gelen tarayıcı yazma istekleri reddediliyor. |
| Yazılım paketleri | İlk npm taramasında 2 kritik, 17 yüksek ve 34 orta düzey uyarı vardı. | Next.js 16.4.6’dan 16.5.3’e çıkarıldı. Blob depolama, e-posta, içerik temizleme ve doğrulama paketleri güncellendi. Son npm taramasında bilinen uyarı sayısı sıfır. |

Uyarı sayısı bağımlılık zincirinden gelen tekrarları da kapsar. Sonuç yalnızca tarama anında npm’in bildiği sorunları gösterir. Bu çalışma bağımsız sızma testi kapsamına girmez.

## Kod artık nasıl düzenleniyor?

Tek uygulama içinde işlevleri ayrı modüllerde topladım. Aynı veritabanı ve mevcut yayın düzeni korunuyor. Bu ölçekte üç ayrı sunucu işletme ihtiyacı yok.

- **Ortak altyapı** — Veritabanı bağlantısı, oturumlar, parola kontrolü, istek okuma ve gizli anahtar doğrulama [lib/server](../lib/server) altında. Bir ürünün diğerinin iç koduna bağlanmasını önlemek için otomatik kod kontrolü ekledim.
- **Presales** — 1.435 satırlık tek yönetim dosyasındaki 60 işlemi [sekiz dosyaya](../lib/presales/actions) ayırdım. Örneğin anketlerle ilgili değişiklikler artık müşteri belgeleriyle aynı dosyada yapılmıyor.
- **Spark** — HubSpot’ta hangi alanların değiştirilebileceği ve değişikliklerin nasıl doğrulanacağı [ayrı bir dosyada](../lib/spark/hygienePolicy.ts). Mevcut finansal kurallar korundu.
- **Web sitesi** — Ortak sunucu kontrollerini kullanıyor. Türkçe ve İngilizce sayfalar, Soro içerikleri ve asistanın cevap kuralları korundu.
- **Bakım** — [Kurulum belgesi](../README.md), ürün notları ve örnek ayarlar güncellendi. Kod kuralları, tür denetimi ve testler tek komutla çalışıyor. Yayın öncesi teste korumalı sayfalar ve API’ler eklendi.

## Doğrulama

Node.js 24.24.0 ile temiz kurulum yaptım. Testlerde geçici PostgreSQL 15 ve deneme hesapları kullandım.

| Kontrol | Sonuç |
| --- | --- |
| Kod kalitesi, TypeScript ve üretim derlemesi | Geçti. 77 sayfa derleme sırasında üretildi. |
| Birim testleri | 433 geçti. 60 yönetim işleminin her biri oturumsuz çağrıya karşı test edildi. |
| Ek senaryolar | 8 anket, 47 Spark asistanı ve 6 Amplemarket senaryosu geçti. |
| Veritabanı | 31 şema adımı boş veritabanında uygulandı. 5 entegrasyon testi geçti. Hatalı satış sorumlusu seçildiğinde şirket kaydının geri alındığı doğrulandı. |
| Yerel Chrome | 1440×900, 320×568, 568×320 ve 390×600 boyutlarında menü, dil, çerez, form ve sohbet kontrolleri geçti. |
| Özel ekranlar | Presales hesap sayfası ve şifre değişikliği sonrası oturum iptali geçti. Spark girişinde 2027 seçimi korundu. Rapor verisi boştu. |

**Doğrulama sınırı** — Form gönderimleri ve sohbetler test verileriyle çalıştı. Fiziksel telefon, gerçek müşteri dosyaları, canlı HubSpot yazımı, e-posta teslimi, Groq yanıtları, özel Blob yedekleri ve üretim zamanlayıcıları bu çalışmada sınanmadı. Dış servislere müşteri verisi gönderilmedi. Canlı izinler veya parolalar değiştirilmedi.

## Kalan işler ve öncelikler

1. **Önce müşteri dosyaları.** Mevcut Drive paylaşım düzeninde doğrudan dosya bağlantısını bilen kişi, portal bağlantısı kapansa bile dosyayı açabilir. Önce erişimi kontrol eden bir indirme yolu hazırlayıp mevcut bağlantıları taşıyın. Ardından Drive paylaşımını daraltın. Bu sırayı korumak eski müşteri bağlantılarının kesilmesini önler.
2. **Yayın öncesi.** Test ortamında özel Blob yedekleme ve geri yükleme, Sanity yönetim ekranı, Drive yükleme, e-posta, asistan ve CRM bağlantısını doğrulayın. Özellikle Blob paketi ana sürüm değiştirdi. Sanity ve Amplemarket için eski anahtar içeren URL’ler uyumluluk amacıyla çalışıyor. Bağlantılar güncellendiğinde anahtarları istek başlığına taşıyıp eskilerini yenileyin.
3. **Ekip erişimi.** Ortak şifreleri kişisel hesaplar ve çok adımlı girişle değiştirin. Böylece ekipten ayrılan birinin erişimi ayrı kaldırılabilir ve CRM değişikliklerini kimin yaptığı izlenebilir.
4. **Sonraki bakım.** Sohbet kayıtlarının saklama süresini ve erişim izinlerini gözden geçirin. Spark ekranını ve sorgu planlama kodunu ayrı sorumluluklara göre küçültün. Eski dist klasörünün kullanımını doğruladıktan sonra üretilen dosyaları sürüm takibinden çıkarın. Bağımlılık uyarılarını düzenli tarayın.

## Teknik dayanak

Next.js güncellemesinde üreticinin [Aralık 2026 güvenlik duyurusunu](https://nextjs.org/blog/december-2026-security-release) ve [sunucu tarafı veri güvenliği rehberini](https://nextjs.org/docs/app/guides/data-security) esas aldım. Projeye özel bulgular kod incelemesine ve yukarıdaki yerel testlere dayanıyor.
