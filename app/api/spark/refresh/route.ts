import { NextRequest, NextResponse } from "next/server";
import { verifySessionToken } from "@/lib/presales/session";
import { refreshSparkData } from "@/lib/spark/cache";

export const maxDuration = 240;
export const dynamic = "force-dynamic";

const SPARK_SESSION_COOKIE = "spark_session";
let refreshInFlight: Promise<
  Awaited<ReturnType<typeof refreshSparkData>>
> | null = null;

export async function POST(request: NextRequest) {
  const session = request.cookies.get(SPARK_SESSION_COOKIE)?.value;
  if (!(await verifySessionToken(session, "spark"))) {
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
