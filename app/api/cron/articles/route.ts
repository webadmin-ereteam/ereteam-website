import { timingSafeEqual } from "node:crypto";
import { syncArticleArchive } from "@/lib/soro";
export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  const expected = process.env.CRON_SECRET;
  const token = request.headers.get("authorization")?.replace(/^Bearer /, "");
  if (!expected || !token || Buffer.byteLength(expected) !== Buffer.byteLength(token) || !timingSafeEqual(Buffer.from(expected), Buffer.from(token))) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const headers = { "Cache-Control": "no-store" };
  try {
    return Response.json(await syncArticleArchive(), { headers });
  } catch {
    console.warn("Article archive synchronization failed");
    return Response.json({ error: "Article archive synchronization failed" }, { status: 503, headers });
  }
}
