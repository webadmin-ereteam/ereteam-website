import "server-only";
import { Pool } from "pg";
import type { WebsiteArticle } from "./article-model";

const globalStore = globalThis as unknown as { websiteArticlePool?: Pool };
function database() {
  if (!process.env.DATABASE_URL) return undefined;
  return globalStore.websiteArticlePool ??= new Pool({ connectionString: process.env.DATABASE_URL, max: 2, connectionTimeoutMillis: 5000, query_timeout: 5000, statement_timeout: 5000, idleTimeoutMillis: 10000 });
}
export async function readArticleArchive(): Promise<WebsiteArticle[]> {
  const pool = database();
  if (!pool) return [];
  const result = await pool.query<{ payload: WebsiteArticle }>('SELECT payload FROM "WebsiteArticle" ORDER BY "publishedAt" DESC NULLS LAST');
  return result.rows.map((row) => row.payload);
}
export async function persistArticles(articles: WebsiteArticle[]) {
  const pool = database();
  if (!pool || !articles.length) return;
  // One atomic batch; existing identities and slugs are immutable. Never delete missing feed items.
  await pool.query(`INSERT INTO "WebsiteArticle" (id, slug, payload, "publishedAt", "updatedAt")
    SELECT x.id, x.slug, x.payload, (x.payload->>'publishedAt')::timestamptz, now()
    FROM jsonb_to_recordset($1::jsonb) AS x(id text, slug text, payload jsonb)
    ON CONFLICT (id) DO UPDATE SET payload = jsonb_set(
      jsonb_set(EXCLUDED.payload, '{slug}', to_jsonb("WebsiteArticle".slug)),
      '{aliases}', (SELECT jsonb_agg(DISTINCT value) FROM jsonb_array_elements(
        COALESCE("WebsiteArticle".payload->'aliases', '[]'::jsonb) || COALESCE(EXCLUDED.payload->'aliases', '[]'::jsonb) || jsonb_build_array(EXCLUDED.slug, "WebsiteArticle".slug)
      ))), "publishedAt" = EXCLUDED."publishedAt", "updatedAt" = now()
    WHERE "WebsiteArticle".payload IS DISTINCT FROM EXCLUDED.payload`, [JSON.stringify(articles.map((a) => ({ id: a.id, slug: a.slug, payload: a })))]);
}
