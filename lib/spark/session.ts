import "server-only";

import type { NextRequest } from "next/server";
import { sessionCookies } from "@/lib/server/cookies";
import { verifySessionToken } from "@/lib/server/session";

export function hasSparkSession(cookies: Pick<NextRequest["cookies"], "get">) {
  return verifySessionToken(cookies.get(sessionCookies.spark)?.value, "spark");
}
