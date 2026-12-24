import { hasBearerToken } from "@/lib/server/secrets";
import { dailyCheck } from "@/lib/operations/health";

export const dynamic = "force-dynamic";
export const maxDuration = 180;
const headers = { "Cache-Control": "private, no-store" };
export async function GET(req: Request) {
  if (!hasBearerToken(req, process.env.CRON_SECRET)) {
    return Response.json({ error: "Unauthorized" }, { status: 401, headers: { "Cache-Control": "no-store" } });
  }
  try {
    const check = await dailyCheck();
    const ok = !!check.spark && check.chat && check.feed && check.article && check.archived && !check.timedOut?.length;
    return Response.json({ ok, check }, { headers, status: ok ? 200 : 503 });
  } catch {
    console.warn("Daily health report unavailable");
    return Response.json({ ok: false }, { status: 503, headers });
  }
}
