import { timingSafeEqual } from "node:crypto";
import { syncArticleArchive } from "@/lib/soro";
export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  const expected = process.env.CRON_SECRET;
  const token = request.headers.get("authorization")?.replace(/^Bearer /, "");
  if (!expected || !token || Buffer.byteLength(expected) !== Buffer.byteLength(token) || !timingSafeEqual(Buffer.from(expected), Buffer.from(token))) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const headers = { "Cache-Control": "no-store" };
  try {
    const archive = await syncArticleArchive();
    const syncedAt = new Date().toISOString();
    console.info("Article archive synchronized", { syncedAt, articles: archive.articles });
    return Response.json({ ...archive, syncedAt, persisted: true }, { headers });
  } catch {
    console.warn("Article archive synchronization failed", { failedAt: new Date().toISOString() });
    return Response.json({ persisted: false, error: "Article archive synchronization failed" }, { status: 503, headers });
  }
}
