import { hygieneOutcome } from "./reportView";
import type { HygieneProperty } from "./hygiene";
import type { SparkRecord } from "./types";

export const hygieneReasons = {
  verified: "Yeni değer HubSpot’tan tekrar okunarak doğrulandı.",
  changed: "Alan rapor alındıktan sonra doldurulmuş. Değerin üzerine yazılmadı.",
  year: "Kayıt artık seçili rapor yılında değil.",
  inactiveDeal: "Fırsatın açık olduğu doğrulanamadı.",
  inactiveOrder: "Sipariş artık açık değil.",
  excludedInvoice: "Fatura artık rapor kapsamına girmiyor.",
  alreadyPaid: "Fatura HubSpot’ta zaten ödendi olarak işaretli.",
  invoiceStatus: "Faturanın ödeme durumu rapordan sonra değişmiş.",
  date: "Kapanış tarihi değişmiş veya artık gecikmiş değil.",
  amount: "Tutar alanında artık sıfırdan farklı bir değer var.",
  currency: "Para birimi değişmiş veya doğrulanamadı.",
  mixedCurrency: "Gruptaki diğer kaydın para birimi doğrulanamadığı için bu tutar yazılmadı.",
  missing: "HubSpot bu kaydı döndürmedi. Kaydın varlığını ve erişimi kontrol edin.",
  unreadable: "Güncel kayıt okunamadı. Değişiklik gönderilmedi.",
  invalid: "Mevcut alan değeri doğrulanamadı. Değişiklik gönderilmedi.",
  write: "HubSpot güncellemeyi onaylamadı ve istenen değer kayıtta bulunamadı.",
  mismatch: "Tekrar okunan değer istenen değişiklikle eşleşmedi.",
  readback: "Değişiklik gönderildi ancak sonuç okunamadı. Tekrar denemeden önce raporu yenileyin.",
  network: "Yanıt alınamadı. Tekrar denemeden önce raporu yenileyin.",
  rate: "İstek sınırına ulaşıldı. Bir süre bekleyip tekrar deneyin.",
  unavailable: "Güncelleme doğrulanamadı. Yenileyip tekrar kontrol edin.",
} as const;

export type HygieneReason = keyof typeof hygieneReasons;
type Reference = Pick<SparkRecord, "objectType" | "id">;
export const hygieneKey = (row: Reference) => row.objectType + ":" + row.id;
export type HygieneResponse = Parameters<typeof hygieneOutcome>[1] & {
  reasons?: Array<Reference & { reason: HygieneReason }>;
};

export type HygieneChange = {
  property: HygieneProperty;
  values: string[];
  currency?: string;
  description: string;
};
export type HygieneResultRow = {
  record: SparkRecord;
  status: "updated" | "conflicts" | "failed";
  reason: string;
};
export type HygieneResult = {
  generatedAt: string;
  change: HygieneChange;
  rows: HygieneResultRow[];
};

export function resultRows(records: SparkRecord[], response: HygieneResponse, fallback?: string) {
  const outcome = hygieneOutcome(records, response);
  const reasons = new Map(response.reasons?.map((item) => [hygieneKey(item), item.reason]));
  const rows = records.map((record): HygieneResultRow => {
    const status = outcome.updated.includes(record) ? "updated" : outcome.conflicts.includes(record) ? "conflicts" : "failed";
    const code = reasons.get(hygieneKey(record));
    const reason = code && Object.hasOwn(hygieneReasons, code) ? hygieneReasons[code] : undefined;
    return {
      record, status,
      reason: status === "updated" ? hygieneReasons.verified : reason ?? fallback
        ?? (status === "conflicts" ? "Kayıt artık bu düzeltmeye uygun değil." : hygieneReasons.unavailable),
    };
  });
  return { outcome, rows };
}

// A retry replaces only its own failed rows. Keep earlier confirmations and conflicts visible.
export function mergeRetry(previous: HygieneResultRow[], retry: HygieneResultRow[]) {
  const replacements = new Map(retry.map((item) => [hygieneKey(item.record), item]));
  return previous.map((item) => item.status === "failed" ? replacements.get(hygieneKey(item.record)) ?? item : item);
}
