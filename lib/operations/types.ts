export const areas = {
  spark: "Spark raporu", refresh: "Spark yenileme", list: "Makale dizini ve RSS",
  article: "Tekil yazı", chat: "Site asistanı", sync: "Arşiv eşitleme", lead: "Talep formu",
  assistant: "Spark asistanı", hygiene: "Spark kayıt düzeltme",
} as const;
export type Area = keyof typeof areas;
export type UsageRow = { day: string; area: Area; bytes: number; queries: number };

export type Check = {
  at: string;
  spark?: { generated: string; backup: boolean };
  chat: boolean; feed: boolean; article: boolean; latest?: string;
  providerBytes?: number; timedOut?: string[];
};
export type Archive = { at: string; ok: boolean; reason?: "database" | "feed" | "unknown"; synced?: string };
export type State = { check?: Check; archive?: Archive };
export type SystemInfo = State & {
  now: string; stale: boolean; archiveDue: boolean;
  rows: UsageRow[] | null; quota: { bytes: number; max: number; at: string; source: "neon" | "estimate" } | null;
  alert: 0 | 70 | 90 | 100; exhausted: boolean; monitorUnavailable: boolean;
};
