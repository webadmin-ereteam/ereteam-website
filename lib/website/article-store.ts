import "server-only";
import { websiteDatabase as database, measured } from "@/lib/operations/traffic";
import type { ArticleHeader, WebsiteArticle } from "./article-model";

type CompactHeader = Omit<ArticleHeader, "title" | "excerpt" | "image" | "publishedAt">;

export async function readArticleHeaders(bundled: readonly ArticleHeader[] = []): Promise<ArticleHeader[]> {
  const pool = database();
  if (!pool) throw new Error("Article archive unavailable");
  // articleVersion covers these four fields and the HTML. Always fetch the
  // canonical slug, aliases, author and other independently editable metadata.
  const known = new Map(bundled.map(a => [a.id, a]));
  const versions = Object.fromEntries(bundled.map(a => [a.id, a.shareVersion]));
  const headers = await measured("list", pool.query<{ header: CompactHeader | ArticleHeader }>(
    `SELECT CASE WHEN ($1::jsonb ->> id) = (payload ->> 'shareVersion')
       THEN payload - ARRAY['content','plainContent','title','excerpt','image','publishedAt']
       ELSE payload - ARRAY['content','plainContent']
     END AS header FROM "WebsiteArticle"`, [JSON.stringify(versions)],
  ).then(result => result.rows.map(row => row.header)));
  return headers.map(header => {
    if ("title" in header) return header;
    const match = known.get(header.id);
    if (!match || match.shareVersion !== header.shareVersion) throw new Error("Article version mismatch");
    const { title, excerpt, image, publishedAt } = match;
    return { ...header, title, excerpt, ...(image !== undefined && { image }),
      ...(publishedAt !== undefined && { publishedAt }) };
  });
}

export async function readArticleBodies(ids: string[]): Promise<WebsiteArticle[]> {
  if (!ids.length) return [];
  const pool = database();
  if (!pool) throw new Error("Article archive unavailable");
  const result = await pool.query<{ payload: WebsiteArticle }>(
    'SELECT payload FROM "WebsiteArticle" WHERE id = ANY($1::text[])', [ids],
  );
  return result.rows.map((row) => row.payload);
}

export async function persistArticles(articles: WebsiteArticle[]) {
  const pool = database();
  if (!articles.length) return;
  if (!pool) throw new Error("Article archive unavailable");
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
