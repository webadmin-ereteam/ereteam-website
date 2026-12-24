"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { sessionCookies, sessionOptions } from "@/lib/server/cookies";
import { verifyDatabaseLogin } from "@/lib/server/loginLimit";
import { createSessionToken } from "@/lib/server/session";
import { verifyAdminPassword } from "./auth";

function returnPath(input: FormDataEntryValue | null) {
  const root = "/presales/admin";
  if (typeof input !== "string" || !input.startsWith(root)) return root;
  const url = new URL(input, "https://localhost");
  if (url.pathname !== root && !url.pathname.startsWith(root + "/")) return root;
  return url.pathname + url.search;
}

export async function loginAdmin(formData: FormData) {
  const username = String(formData.get("username") ?? "").trim();
  const password = String(formData.get("password") ?? "").trim();
  const next = returnPath(formData.get("next"));
  const result = await verifyDatabaseLogin("presales", () => verifyAdminPassword(username, password));
  if (result.status !== "authorized") {
    const query = new URLSearchParams({ error: result.status === "invalid" ? "1" : result.status, next });
    if (result.status === "locked") query.set("retry", String(result.retryAfterMinutes));
    redirect("/presales/login?" + query);
  }

  const token = await createSessionToken(result.value, "presales");
  (await cookies()).set(sessionCookies.presales, token, sessionOptions);
  redirect(next);
}

export async function logoutAdmin() {
  (await cookies()).delete(sessionCookies.presales);
  redirect("/presales/login");
}
