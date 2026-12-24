import "server-only";

import { cache } from "react";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { getCurrentSessionEpoch } from "./auth";
import { sessionCookies } from "@/lib/server/cookies";
import { getSessionPayload } from "@/lib/server/session";

export async function hasCurrentAdminSession(): Promise<boolean> {
  const token = (await cookies()).get(sessionCookies.presales)?.value;
  const payload = await getSessionPayload(token, "presales");
  if (!payload) return false;

  const currentEpoch = await getCurrentSessionEpoch();
  return payload.epoch === currentEpoch;
}

export async function requireCurrentAdminSession(): Promise<void> {
  if (!(await hasCurrentAdminSession())) {
    throw new Error("Unauthorized");
  }
}

// Deduplicate only within a server render. Actions always re-check the database.
const adminForRender = cache(hasCurrentAdminSession);

export async function requireAdminPage() {
  if (!(await adminForRender())) redirect("/presales/login");
}
