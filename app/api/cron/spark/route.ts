import { NextRequest, NextResponse } from "next/server";
import { runSparkSchedule } from "@/lib/spark/cache";

export const maxDuration = 240;

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET || process.env.SPARK_CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    const result = await runSparkSchedule();
    return NextResponse.json({ ok: true, ...result }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    console.error("Spark scheduled report failed");
    return NextResponse.json({ ok: false, error: "Spark scheduled report failed" }, { status: 503 });
  }
}
