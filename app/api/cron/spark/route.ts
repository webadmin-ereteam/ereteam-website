import { hasBearerToken } from "@/lib/server/secrets";
import { NextRequest, NextResponse } from "next/server";
import { runSparkSchedule } from "@/lib/spark/cache";

export const maxDuration = 240;

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  if (!hasBearerToken(request, process.env.CRON_SECRET || process.env.SPARK_CRON_SECRET)) {
    return Response.json({ error: "Unauthorized" }, { status: 401, headers: { "Cache-Control": "no-store" } });
  }
  try {
    const result = await runSparkSchedule();
    return NextResponse.json({ ok: true, ...result }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    console.error("Spark scheduled report failed");
    return NextResponse.json({ ok: false, error: "Spark scheduled report failed" }, { status: 503 });
  }
}
