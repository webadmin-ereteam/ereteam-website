import type { OverviewCountry, OverviewDomain, OverviewRevenue } from "./overview";
import type { SparkData, SparkRecord } from "./types";

const calendar = new Intl.DateTimeFormat("tr-TR", {
  day: "numeric", month: "short", year: "numeric", timeZone: "Europe/Istanbul",
});
const timestamp = new Intl.DateTimeFormat("tr-TR", {
  day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Istanbul",
});

export const sparkTimestamp = (value: string) => timestamp.format(new Date(value));

export function calendarPeriod(year: number, first = 1, last = 12) {
  const start = calendar.format(new Date(Date.UTC(year, first - 1, 1)));
  const end = calendar.format(new Date(Date.UTC(year, last, 0)));
  return start + " – " + end;
}

const overdue = "Plan tarihi geçenler kendi döneminde kalır.";

export const calculationRules = {
  overdue,
  invoice: "Faturalar kesim tarihine göre toplanır. İptaller hariçtir.",
  order: "Açık siparişler planlanan fatura tarihine göre toplanır. " + overdue,
  pipeline: "Aktif fırsatların planlanan kapanış tarihine göre tam USD tutarı kullanılır.",
  weighted: "Ağırlıklı pipeline, aktif fırsatların HubSpot’taki ağırlıklı USD tutarları toplamıdır.",
  guaranteed: "Garanti gelir = iptal edilmemiş faturalar + açık siparişler.",
  forecast: "Forecast = garanti gelir + ağırlıklı pipeline.",
  target: "Şirketin yıllık hedefi = lisans hedefi + servis hedefi.",
  coverage: "Kapsama oranı = ilgili tutar / yıllık şirket hedefi.",
  contribution: "Seçili kapsamın katkısı = kapsamdaki tutar / yıllık şirket hedefi.",
  remaining: "Kalan tutar, yıllık şirket hedefinden garanti gelir çıkarılarak bulunur. Alt sınır sıfırdır.",
  unavailable: "Yıllık hedef tanımlı değil veya okunamadı. Oran ve kalan tutar hesaplanmaz.",
  independent: "Özet filtreleri yalnızca yönetici özetinde ve buradan açılan kayıtlarda geçerlidir.",
  overlap: "Bir kayıt birden fazla gruba girebilir.",
};

export function overviewLabel(country: OverviewCountry, domain: OverviewDomain, revenue: OverviewRevenue) {
  return [
    { Turkiye: "TR", USA: "US", all: "" }[country],
    { dcai: "DC&AI", ep: "EP", im: "IM", all: "" }[domain],
    { license: "Lisans", service: "Servis", all: "" }[revenue],
  ].filter(Boolean).join(" · ");
}

export type CalculationScope = {
  period: string;
  selection: string;
  formula?: string;
  usesTarget?: boolean;
};

export function revenueRule(forecast: boolean, target: boolean, filtered: boolean) {
  const rules = calculationRules;
  return [rules.guaranteed, forecast && rules.forecast, !target ? rules.unavailable
    : filtered ? rules.contribution : rules.coverage, rules.overdue].filter(Boolean).join(" ");
}

export function reportScopes(
  data: Pick<SparkData, "reportDate" | "periodStart" | "periodEnd" | "weeklyMovementScope">,
  overview: string,
  filtered: boolean,
  target: boolean,
) {
  const year = Number(data.reportDate.slice(0, 4));
  const period = calendarPeriod(year);
  const annual: CalculationScope = { period, selection: "Tüm şirket" };
  const summary = { period, selection: overview };
  const movement = {
    period: sparkTimestamp(data.periodStart) + " – " + sparkTimestamp(data.periodEnd),
    selection: [overview, "New Business", data.weeklyMovementScope === "all-close-years"
      ? "Tüm kapanış yılları" : year + " kapanış planı"].join(" · "),
  };
  const rules = calculationRules;
  const forecast = revenueRule(true, target, filtered);
  return {
    annual, summary, movement,
    guaranteed: { ...summary, usesTarget: target, formula: revenueRule(false, target, filtered) },
    forecast: { ...summary, usesTarget: target, formula: forecast },
    target: { ...summary, usesTarget: target, formula: [forecast, target && rules.target, target && !filtered && rules.remaining].filter(Boolean).join(" ") },
    periods: (first: number, last = first) => ({ ...annual, period: calendarPeriod(year, first, last) }),
    segment: (selection: string) => ({ period, selection }),
    newDeals: { ...movement, formula: "Dönemde açılan ve hâlâ aktif olan fırsatların tam USD tutarı. Tarih, oluşturulma günüdür." },
    won: { ...movement, formula: "Dönemde kazanılan fırsatların kapanış tarihine göre tam USD tutarı." },
    lost: { ...movement, formula: "Dönemde kaybedilen fırsatların kapanış tarihine göre tam USD tutarı." },
  };
}

export function rowCalculation(rows: SparkRecord[], mode: "amount" | "weighted" | "forecast") {
  if (mode === "weighted") return calculationRules.weighted;
  if (mode === "forecast") return calculationRules.forecast;
  const types = new Set(rows.map(row => row.objectType));
  if (types.size === 1 && types.has("Invoice")) return calculationRules.invoice;
  if (types.size === 1 && types.has("Order")) return calculationRules.order;
  if (types.size === 1 && types.has("Deal") && !rows.some(row => row.issues?.length)) return calculationRules.pipeline;
  return "Listelenen kayıtların USD tutarları toplanır.";
}

export function detailFilters(values: { query: string; objectType: string; stage: string; owner: string; country: string }) {
  const { query, objectType, stage, owner, country } = values;
  return [query.trim() && "Arama “" + query.trim() + "”", objectType && "Tür " + objectType,
    stage && "Aşama " + stage, owner && "Owner " + owner, country && "Ülke " + country].filter(Boolean).join(" · ");
}
