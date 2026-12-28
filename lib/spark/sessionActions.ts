"use server";

import { sparkLoginPath, sparkReturnPath } from "./sessionPath";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { verifySparkLogin } from "./loginLimit";
import { verifyPassword } from "@/lib/server/passwordHash";
import { sessionCookies, sessionOptions } from "@/lib/server/cookies";
import { createSessionToken } from "@/lib/server/session";

export async function loginSpark(formData: FormData) {
  if (!(formData instanceof FormData)) redirect(sparkLoginPath("/spark", "1"));
  const password = String(formData.get("password") ?? "").trim();
  const next = sparkReturnPath(formData.get("next"));
  const storedPassword = process.env.SPARK_PASSWORD?.trim();
  if (!storedPassword) redirect(sparkLoginPath(next, "unavailable"));
  const result = await verifySparkLogin(() => verifyPassword(password, storedPassword));
  if (result.status === "locked") redirect(sparkLoginPath(next, "locked", result.retryAfterMinutes));
  if (result.status !== "authorized") redirect(sparkLoginPath(next, result.status === "invalid" ? "1" : "unavailable"));

  const token = await createSessionToken(0, "spark");
  (await cookies()).set(sessionCookies.spark, token, sessionOptions);
  redirect(next);
}
