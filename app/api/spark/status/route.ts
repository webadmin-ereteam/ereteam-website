import type { NextRequest } from "next/server";
import { hasSparkSession } from "@/lib/spark/session";
import { systemStatus } from "@/lib/operations/status";

export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store" };
export async function GET(req: NextRequest) {
  if (!await hasSparkSession(req.cookies)) {
    return Response.json({ error: "Unauthorized" }, { status: 401, headers });
  }
  return Response.json(await systemStatus(), { headers });
}
