import { obserian } from "@/lib/website/obserian";
import QualityGuide from "@/app/insights/data-quality-tools/page";
import { qualityGuide } from "@/lib/website/data-quality-guide";
import { QUALITY_GUIDE } from "./locales";
import Home from "@/app/page";
import Services from "@/app/services/page";
import Data from "@/app/services/data-cloud-ai/page";
import Finance from "@/app/services/financial-performance-intelligence/page";
import Marketing from "@/app/services/marketing-intelligence/page";
import Products from "@/app/products/page";
import Obserian from "@/app/products/obserian/page";
import Pharmeta from "@/app/products/pharmeta/page";
import Maturytics from "@/app/products/maturytics/page";
import About from "@/app/about/page";
import Company from "@/app/about/company/page";
import Careers from "@/app/about/careers/page";
import Partners from "@/app/partners/page";
import Stories from "@/app/use-cases/page";
import Contact from "@/app/contact/page";
import Privacy from "@/app/privacy-policy/page";
import Discover from "@/app/insights/page";
import Guides from "@/app/insights/guides/page";
import type { SiteLocale } from "./locales";
import type { ComponentType } from "react";

type Page = { component?: ComponentType<{ locale?: SiteLocale }>; title: string; description: string; image?: string };
export const corporatePages: Record<string, Page> = {
  "/": { component: Home, title: "Ereteam | Veriye Hayat Veriyoruz", description: "25 yıllık kurumsal veri ve analitik deneyimi. Veri, bulut, yapay zekâ, finansal performans ve pazarlama analitiği danışmanlığı.", image: "/images/editorial/hero-data-ai.png" },
  "/services": { component: Services, title: "Hizmetlerimiz", description: "Veri, bulut ve yapay zekâ, finansal performans ve pazarlama analitiği hizmetlerimizle tanışın." },
  "/services/data-cloud-ai": { component: Data, title: "Veri, Bulut ve Yapay Zekâ", description: "Veri mühendisliği, veri yönetişimi, bulut platformları ve yapay zekâ uygulamaları için kurumsal danışmanlık.", image: "/images/editorial/service-data-ai-v2.png" },
  "/services/financial-performance-intelligence": { component: Finance, title: "IBM Planning Analytics ve Bütçe Planlama Danışmanlığı", description: "IBM Planning Analytics ve TM1 ile kurumsal bütçe planlama, rolling forecast, personel bütçesi ve finansal konsolidasyon. Proje kapsamını Ereteam ile belirleyin.", image: "/images/editorial/service-finance-v2.png" },
  "/services/marketing-intelligence": { component: Marketing, title: "Pazarlama Analitiği", description: "Müşteri analitiği, kampanya yönetimi ve pazarlama performansını birleştiren kurumsal çözümler.", image: "/images/editorial/service-marketing-v2.png" },
  "/products": { component: Products, title: "Ürünlerimiz", description: "Obserian, Pharmeta ve Maturytics: kurumsal veri ve analitik ihtiyaçları için geliştirilen Ereteam ürünleri." },
  "/products/obserian": { component: Obserian, title: obserian.tr.title, description: obserian.tr.description, image: "/images/editorial/product-obserian-v2.png" },
  "/products/pharmeta": { component: Pharmeta, title: "Pharmeta – Yapay Zekâ Destekli Veri Platformu", description: "Ürün ve müşteri verilerini eşleştirme, standartlaştırma ve ortak kayıtlarda birleştirme için Pharmeta.", image: "/images/editorial/product-pharmeta-v3.png" },
  "/products/maturytics": { component: Maturytics, title: "Maturytics – Veri ve Analitik Olgunluk Değerlendirmesi", description: "Veri, analitik ve yapay zekâ yetkinliklerini değerlendirerek öncelikli dönüşüm yol haritası oluşturun.", image: "/images/editorial/product-maturytics-v2.png" },
  "/about": { component: About, title: "Ereteam Hakkında", description: "2001'den bu yana kurumsal veri ve analitik alanında çalışan Ereteam'i, ekibimizi ve yaklaşımımızı tanıyın." },
  "/about/company": { component: Company, title: "Şirketimiz", description: "Ereteam’in hikâyesi, uzmanlık alanları, yaklaşımı ve ortaklar kurulu." },
  "/about/careers": { component: Careers, title: "Kariyer", description: "Ereteam'de veri, analitik, finansal planlama ve yazılım alanındaki kariyer fırsatlarını inceleyin." },
  "/partners": { component: Partners, title: "Teknoloji İş Ortaklarımız", description: "IBM, AWS, Databricks, Alteryx, Tableau ve diğer teknoloji platformlarıyla kurumsal uygulama deneyimimiz." },
  "/use-cases": { component: Stories, title: "Başarı Hikâyeleri", description: "Bankacılık, sigortacılık, telekom, ilaç, perakende ve üretim alanlarındaki veri ve analitik uygulamalarımız." },
  "/insights": { component: Discover, title: "Ereteam’i Keşfedin", description: "Veri ve analitik yazıları, planlama rehberleri, başarı hikâyeleri ve Ereteam’den güncel paylaşımlar." },
  [QUALITY_GUIDE]: { component: QualityGuide, title: qualityGuide.tr.title, description: qualityGuide.tr.description },
  "/insights/guides": { component: Guides, title: "Finansal Planlama Rehberleri", description: "Kurumsal bütçe, rolling forecast, senaryo, personel ve nakit akışı planlaması için uygulama rehberleri." },
  "/insights/articles": { title: "Makaleler", description: "Kurumsal veri, bulut, yapay zekâ ve finansal planlama üzerine özgün İngilizce makalelerimiz; ayrıca Türkçe planlama rehberleri." },
  "/social-media": { title: "Ereteam'den Güncel Paylaşımlar", description: "Ereteam'in veri, yapay zekâ, finansal planlama ve şirket yaşamı üzerine LinkedIn paylaşımlarını takip edin." },
  "/contact": { component: Contact, title: "İletişim", description: "Kurumsal veri, analitik veya finansal planlama projenizi Ereteam ile görüşün. ABD ve Türkiye ofislerimize ulaşın." },
  "/privacy-policy": { component: Privacy, title: "Gizlilik ve Kişisel Veriler", description: "Ereteam'in gizlilik bilgilerine, kişisel veri aydınlatma metinlerine ve başvuru belgelerine ulaşın." },
};
