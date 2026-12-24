# Ereteam web platformu | Teknik inceleme

**24 Aralık 2026 · Web sitesi, Spark ve Presales**

Üç bölüm aynı uygulamada kaldı. Ortak altyapıyı ayırdım, erişim kontrollerini güçlendirdim ve kayıtların yarım kalabildiği işlemleri düzelttim. Sayfa tasarımına, içeriklere, fiyat ve gelir hesaplarına, anket akışına ve mevcut bağlantılara dokunmadım. Yeni bir veritabanı değişikliği gerekmiyor. Değişiklikler [canlı sitede](https://www.ereteam.com/).

**Öncelikli konu Neon kotası.** Veritabanı sağlayıcısının veri aktarım kotası dolmuş. Web sitesi çalışıyor ve Spark son raporu özel yedekten açabiliyor. Presales girişi ve makale arşivinin güncellenmesi veritabanı erişimi gerektiriyor. Hemen erişim gerekiyorsa [Neon panelinden](https://console.neon.tech/) uygun plan seçilebilir. Aksi halde [kota yenilenmesi](https://neon.com/docs/introduction/plans) beklenebilir. Ücretli işlem yapmadım.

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

## Yerel doğrulama

Node.js 24.24.0 ile temiz kurulum yaptım. Testlerde geçici PostgreSQL 15 ve deneme hesapları kullandım. Toplam 499 otomatik test geçti. Derleme ve tarayıcı kontrolleri bu sayıya ek.

| Kontrol | Sonuç |
| --- | --- |
| Kod kalitesi, TypeScript ve üretim derlemesi | Geçti. 77 sayfa derleme sırasında üretildi. |
| Birim testleri | 433 geçti. 60 yönetim işleminin her biri oturumsuz çağrıya karşı test edildi. |
| Ek senaryolar | 8 anket, 47 Spark asistanı ve 6 Amplemarket senaryosu geçti. |
| Veritabanı | 31 şema adımı boş veritabanında uygulandı. 5 entegrasyon testi geçti. Hatalı satış sorumlusu seçildiğinde şirket kaydının geri alındığı doğrulandı. |
| Yerel Chrome | 1440×900, 320×568, 568×320 ve 390×600 boyutlarında menü, dil, çerez, form ve sohbet kontrolleri geçti. |
| Özel ekranlar | Presales hesap sayfası ve şifre değişikliği sonrası oturum iptali geçti. Spark girişinde 2027 seçimi korundu. Rapor verisi boştu. |

## Yayın ve canlı kontroller

GitHub üzerinden Vercel’e çıkan `719b749` sürümünün ardından tarayıcıda bir giriş hatası yakaladım. Sayfa henüz yüklenirken form gönderilirse sunucu isteğin kaynağını doğrulayamıyordu. `0af9f84` ile bunu düzelttim. Tarayıcı artık aynı siteye yapılan form gönderiminde kaynağı iletiyor. Dış sitelere özel sayfa adresleri gönderilmiyor. Her iki giriş için yayın öncesi otomatik kontrol ekledim. Presales hesap sayfası geçici veritabanında JavaScript açıkken ve kapalıyken açıldı.

| Alan | Canlıda gördüğüm sonuç |
| --- | --- |
| Site | Türkçe ve İngilizce ana sayfa, makale listesi ve iletişim sayfası açıldı. Masaüstü ve mobil boyutlarda kontrol edilen sayfalarda yatay taşma görmedim. |
| Asistan | Türkçe ve İngilizce gerçek yanıt aldım. İngilizce isteklerden biri sağlayıcı limitine takıldı. Bekleyip tekrarladığımda yanıt geldi. |
| Erişim | Oturumsuz özel sayfalar girişe yönlendi. Yetkisiz özel API ve zamanlanmış görev çağrıları reddedildi. İki giriş formu da erken gönderimde sunucu hatası vermeden yönlendi. |
| Spark | Raporu yeniledim. Giriş, özel yedekten 16.58’de oluşturulan raporun görüntülenmesi ve yetkili durum sorgusu başarılı oldu. Veritabanına kaydı doğrulayamadım. |
| Presales | Neon sorgusu veri aktarım kotası hatası verdi. Giriş güvenli biçimde durdu. Canlı müşteri ekranını ve Excel indirmeyi bu nedenle doğrulayamadım. |
| Sağlık kontrolü | 17.04’te elle çalıştırdığım kontrolde Spark, sohbet, makale ve içerik akışı geçti. Arşiv güncel olmadığı için genel sonuç HTTP 503 oldu. Saatler Türkiye saati. |

Gerçek müşterilere e-posta göndermedim, Drive dosyalarına veya HubSpot kayıtlarına yazmadım. Fiziksel telefon, Sanity yönetim ekranı ve bir sonraki zamanlanmış çalışmanın sonucu bu kontrolün dışında. Üretim veritabanındaki şema geçmişi kota nedeniyle okunamadı.

## Sonraki adımlar

1. **Veritabanı açıldığında** Presales girişini, müşteri ekranını, Excel indirmeyi ve şema durumunu doğrulamak gerekiyor. Makale arşivini ve Spark kaydını yenileyip sağlık kontrolünü tekrarlamak gerekiyor.
2. **2027 planı için** Spark’ın yıllık lisans ve servis hedefleri henüz tanımlı değil. Onaylanan iki tutar USD olarak ayrı girilmeli. Önceki yılın hedeflerini taşımadım.
3. **Erişim ve anahtarlar** aynı kaldı. Ortak şifreler kişisel işlem takibini sınırlar. Kişisel hesaplara geçiş ve anahtar yenileme ertelendi.
4. **Düşük öncelikli işler** Drive paylaşımı ve sohbet kayıtları. Portal bağlantısı kapatılsa bile doğrudan dosya bağlantısı çalışabilir. Paylaşım daraltılmadan önce eski bağlantılar yetki kontrollü bir indirme yoluna taşınmalı. Sohbet kayıtlarının saklama süresi ve erişim izinleri ayrıca değerlendirilebilir.
5. **Bakım** sırasında bağımlılık taramasını tekrarlamak, Spark ekranını ve sorgu kodunu daha küçük parçalara ayırmak, eski `dist` klasörünün hangi süreçlerde kullanıldığını kontrol etmek yararlı olur.

## Teknik dayanak

Next.js güncellemesinde üreticinin [Aralık 2026 güvenlik duyurusunu](https://nextjs.org/blog/december-2026-security-release) ve [sunucu tarafı veri güvenliği rehberini](https://nextjs.org/docs/app/guides/data-security) esas aldım. Projeye özel bulgular kod incelemesine ve yerel testlere ve canlı kontrollere dayanıyor.
