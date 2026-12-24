import { isForeignWrite } from "@/lib/server/request";
import { gzipSync } from "node:zlib";
import type { NextRequest } from "next/server";
import { hasSparkSession } from "@/lib/spark/session";
import { readSparkIndex } from "@/lib/spark/cache";
import { collectSparkReports } from "@/lib/spark/collector";
import { reportDateKey } from "@/lib/spark/time";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

const headers = { "Cache-Control": "private, no-store, no-transform", "Vary": "Cookie" };
const fail = (status: number, error: string) => Response.json({ error }, { status, headers });

// A user explicitly requests one read-only report. Never call a writer, cron or public cache.
// Scope the short-lived compressed copy to this server process and Istanbul reporting date.
let previous: { day: string; expires: number; bytes: Uint8Array<ArrayBuffer> } | undefined;
let running: Promise<Uint8Array<ArrayBuffer>> | undefined;
let retryAt = 0;

async function collect() {
  const now = new Date();
  const reports = await collectSparkReports(now);
  const bytes = new Uint8Array(gzipSync(JSON.stringify(reports)));
  previous = { day: reportDateKey(now), expires: Date.now() + 300_000, bytes };
  return bytes;
}

export async function POST(request: NextRequest) {
  if (isForeignWrite(request)) return fail(403, "Geçersiz istek.");
  if (!(await hasSparkSession(request.cookies))) return fail(401, "Oturum süresi doldu.");
  if (request.headers.get("X-Spark-Report") !== "temporary") return fail(403, "Geçersiz istek.");

  // A healthy store must use the usual persisted snapshots and distributed refresh lease.
  try {
    await readSparkIndex();
    previous = undefined;
    return fail(409, "Veritabanına yeniden erişiliyor. Kayıtlı raporu açmayı deneyin.");
  } catch {
    // The authenticated fallback can read HubSpot without using the database.
  }
  const day = reportDateKey(new Date());
  if (previous && (previous.day !== day || previous.expires <= Date.now())) previous = undefined;
  if (!previous && Date.now() < retryAt) return fail(429, "Bir dakika sonra yeniden deneyin.");
  try {
    const bytes = previous?.bytes ?? await (running ??= collect().finally(() => { running = undefined; }));
    // Next strips Content-Encoding from route responses. Send explicit gzip for all years.
    return new Response(bytes, { headers: { ...headers, "Content-Type": "application/gzip" } });
  } catch {
    retryAt = Date.now() + 60_000;
    console.warn("Spark temporary report collection failed");
    return fail(503, "HubSpot raporu alınamadı. Bir dakika sonra yeniden deneyin.");
  }
}
