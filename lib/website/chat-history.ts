export type SiteMessage = { role: "user" | "assistant"; content: string };
export const MAX_MESSAGE_LENGTH = 2000;
export const HISTORY_LIMIT = 20;

// Old clients inserted a personal form receipt and network failures into chat.
// Apply the same filter when restoring storage and before model calls.
export function conversationMessages(value: unknown): SiteMessage[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item): SiteMessage[] => {
    if (!item || !["user", "assistant"].includes(item.role) || typeof item.content !== "string") return [];
    const text = item.content.trim();
    if (!text) return [];
    if (item.role === "assistant" && (
      (/^(?:Thanks,|Teşekkürler,)/i.test(text) && text.includes("@")) ||
      /^(?:Something went wrong\. Please try again\.|Bir sorun oluştu\. Lütfen tekrar deneyin\.)$/.test(text)
    )) return [];
    return [{ role: item.role, content: text }];
  });
}

export function requestMessages(messages: SiteMessage[]) {
  return conversationMessages(messages)
    .filter(m => m.content.length <= MAX_MESSAGE_LENGTH)
    .slice(-HISTORY_LIMIT);
}
