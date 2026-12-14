"use server";

import { sparkLoginPath, sparkReturnPath } from "./sessionPath";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { verifySparkLogin } from "./loginLimit";
import { verifyPassword } from "@/lib/presales/passwordHash";
import { createSessionToken, SESSION_MAX_AGE_SECONDS } from "@/lib/presales/session";

const SPARK_SESSION_COOKIE = "spark_session";

export async function loginSpark(formData: FormData) {
  const password = String(formData.get("password") ?? "").trim();
  const next = sparkReturnPath(formData.get("next"));
  const storedPassword = process.env.SPARK_PASSWORD?.trim();
  if (!storedPassword) redirect(sparkLoginPath(next, "unavailable"));
  const result = await verifySparkLogin(() => verifyPassword(password, storedPassword));
  if (result.status === "locked") redirect(sparkLoginPath(next, "locked", result.retryAfterMinutes));
  if (result.status !== "authorized") redirect(sparkLoginPath(next, result.status === "invalid" ? "1" : "unavailable"));

  const token = await createSessionToken(0, "spark");
  (await cookies()).set(SPARK_SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: SESSION_MAX_AGE_SECONDS,
    path: "/",
  });
  redirect(next);
}
