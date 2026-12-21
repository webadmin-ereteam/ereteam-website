import { writeStatus } from "@/lib/operations/state";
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
    await writeStatus({ archive: { at: syncedAt, ok: true } }).catch(() => console.warn("Archive health marker unavailable"));
    console.info("Article archive synchronized", { syncedAt, articles: archive.articles });
    return Response.json({ ...archive, syncedAt, persisted: true }, { headers });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    const reason = /^Article archive (read|write) failed$/.test(message) ? "database"
      : message === "Article feed unavailable" ? "feed" : "unknown";
    await writeStatus({ archive: { at: new Date().toISOString(), ok: false, reason } }).catch(() => console.warn("Archive health marker unavailable"));
    console.warn("Article archive synchronization failed", { reason, failedAt: new Date().toISOString() });
    return Response.json({ persisted: false, error: "Article archive synchronization failed" }, { status: 503, headers });
  }
}
