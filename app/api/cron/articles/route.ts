import { hasBearerToken } from "@/lib/server/secrets";
import { writeStatus } from "@/lib/operations/state";
import { syncArticleArchive } from "@/lib/soro";
export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  if (!hasBearerToken(request, process.env.CRON_SECRET)) {
    return Response.json({ error: "Unauthorized" }, { status: 401, headers: { "Cache-Control": "no-store" } });
  }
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
