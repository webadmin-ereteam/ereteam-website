import { timingSafeEqual } from "node:crypto";
import { getSoroArticles } from "@/lib/soro";
export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  const expected = process.env.CRON_SECRET;
  const token = request.headers.get("authorization")?.replace(/^Bearer /, "");
  if (!expected || !token || Buffer.byteLength(expected) !== Buffer.byteLength(token) || !timingSafeEqual(Buffer.from(expected), Buffer.from(token))) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const articles = await getSoroArticles();
  return Response.json({ articles: articles.length, latest: articles[0]?.publishedAt }, { headers: { "Cache-Control": "no-store" } });
}
