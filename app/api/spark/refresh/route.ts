import { isForeignWrite } from "@/lib/server/request";
import { NextRequest, NextResponse } from "next/server";
import { hasSparkSession } from "@/lib/spark/session";
import { refreshSparkData } from "@/lib/spark/cache";

export const maxDuration = 240;
export const dynamic = "force-dynamic";

let refreshInFlight: Promise<
  Awaited<ReturnType<typeof refreshSparkData>>
> | null = null;

export async function POST(request: NextRequest) {
  if (isForeignWrite(request)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  if (!(await hasSparkSession(request.cookies))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    refreshInFlight ??= refreshSparkData().finally(() => {
      refreshInFlight = null;
    });
    const result = await refreshInFlight;
    return NextResponse.json({
      ok: true,
      refreshed: true,
      generatedAt: result.data.generatedAt,
    });
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("Spark veri yenilemesi zaten sürüyor")) {
      return NextResponse.json({ error: "Veri yenilemesi sürüyor. Birkaç dakika sonra tekrar deneyin." }, { status: 409 });
    }
    console.error("Spark refresh unavailable", {
      reason: error instanceof Error ? error.name : "unknown",
      code: error instanceof Error && "code" in error ? error.code : undefined,
    });
    return NextResponse.json({ error: "Veri yenilenemedi. Lütfen tekrar deneyin." }, { status: 503 });
  }
}
