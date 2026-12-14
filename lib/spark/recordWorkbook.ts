import type { WorkSheet, utils } from "xlsx";
import { sparkTimestamp } from "./calculation";

// XLSX stays in the click-triggered import. Both exports keep the first
// sheet's existing columns and order, and explain the selection separately.
export function recordWorkbook(
  spreadsheet: typeof utils,
  records: WorkSheet,
  info: {
    title: string; source: string; updated: string;
    shown: number; matched: number; explanation: string;
    period?: string; selection?: string; filters?: string;
    contribution?: number; target?: number;
  },
) {
  const workbook = spreadsheet.book_new();
  spreadsheet.book_append_sheet(workbook, records, "Kayıtlar");
  const metadata = spreadsheet.aoa_to_sheet([
    ["Rapor", info.title],
    ["Kaynak", info.source],
    ["Veri zamanı (İstanbul)", sparkTimestamp(info.updated)],
    ...(info.period ? [["Dönem (İstanbul)", info.period]] : []),
    ...(info.selection ? [["Kapsam", info.selection]] : []),
    ...(info.filters != null ? [["Detay filtreleri", info.filters || "Yok"]] : []),
    ...info.explanation.split(/(?<=\.) /).map((part, index) => [index ? "" : "Hesaplama", part]),
    ...(info.target != null ? [["Yıllık şirket hedefi (USD)", info.target]] : []),
    ["Kapsamdaki kayıt sayısı", info.matched],
    ["Excel’e aktarılan kayıt", info.shown],
    ...(info.contribution != null ? [["Aktarılan satırların katkısı (USD)", info.contribution]] : []),
  ]);
  metadata["!cols"] = [{ wch: 36 }, { wch: 105 }];
  spreadsheet.book_append_sheet(workbook, metadata, "Kapsam");
  return workbook;
}
