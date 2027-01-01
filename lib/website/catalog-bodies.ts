import type { WebsiteArticle } from "./article-model";

// Create one reader per catalog. Only overlapping, ordered ID lists share work.
export function catalogBodyReader(read: (ids: string[]) => Promise<WebsiteArticle[]>) {
  const pending = new Map<string, Promise<WebsiteArticle[]>>();
  return (ids: string[]) => {
    const key = JSON.stringify(ids);
    const existing = pending.get(key);
    if (existing) return existing;
    const request = read(ids).finally(() => { pending.delete(key); });
    pending.set(key, request);
    return request;
  };
}
