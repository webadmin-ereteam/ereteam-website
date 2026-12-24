// Each editor row submits at least one field. Never use a client-provided
// count as an unchecked loop bound or silently drop all rows on bad input.
export function formRowCount(data: FormData, key: "stageCount" | "questionCount") {
  const raw = data.get(key);
  const count = Number(raw);
  if (typeof raw !== "string" || !raw.trim() || !Number.isSafeInteger(count)
    || count < 0 || count > Array.from(data.keys()).length) {
    throw new Error("Formdaki satır sayısı geçersiz. Sayfayı yenileyip tekrar deneyin.");
  }
  return count;
}
