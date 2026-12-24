"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/server/db";
import { hashPassword } from "@/lib/server/passwordHash";
import { requireCurrentAdminSession } from "@/lib/presales/adminSession";

// Password is optional here — left blank, the existing one (hashed, never
// read back out) stays unchanged, so changing just the username doesn't
// force a password reset too. Whatever is typed gets hashed before it ever
// touches the database.
export async function updateAdminCredentials(formData: FormData) {
  await requireCurrentAdminSession();
  const username = String(formData.get("username") ?? "").trim();
  const password = String(formData.get("password") ?? "").trim();

  if (!username) {
    throw new Error("Kullanıcı adı zorunludur.");
  }

  const existing = await prisma.adminCredential.findFirst();

  if (existing) {
    // Changing the username/password should also invalidate any session
    // token already issued under the old credentials — otherwise a device
    // that's still logged in stays logged in regardless of the change.
    await prisma.adminCredential.update({
      where: { id: existing.id },
      data: {
        username,
        ...(password ? { password: await hashPassword(password) } : {}),
        sessionEpoch: new Date(),
      },
    });
  } else {
    if (!password) {
      throw new Error("İlk kayıtta şifre zorunludur.");
    }
    await prisma.adminCredential.create({ data: { username, password: await hashPassword(password) } });
  }

  revalidatePath("/presales/admin/account");
}

// Invalidates every session token issued so far, on every device — the only
// way to actually revoke a session, since tokens themselves are stateless
// and normal logout just clears the one browser's cookie. Bumping the same
// `sessionEpoch` a credential change already bumps.
export async function revokeAllSessions() {
  await requireCurrentAdminSession();
  const existing = await prisma.adminCredential.findFirst();
  if (!existing) {
    throw new Error("Henüz kayıtlı bir giriş bilgisi yok.");
  }
  await prisma.adminCredential.update({ where: { id: existing.id }, data: { sessionEpoch: new Date() } });
  revalidatePath("/presales/admin/account");
}
