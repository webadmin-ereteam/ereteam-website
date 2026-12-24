import "server-only";

import { prisma } from "@/lib/server/db";
import { verifyPassword } from "@/lib/server/passwordHash";

export async function getAdminUsername(): Promise<string | null> {
  const row = await prisma.adminCredential.findFirst({ select: { username: true } });
  return row?.username ?? process.env.ADMIN_BASIC_USER?.trim() ?? null;
}

// Use bootstrap credentials only after confirming that the table is empty.
// Return the version from the exact row whose password was verified.
export async function verifyAdminPassword(username: string, password: string): Promise<number | null> {
  const row = await prisma.adminCredential.findFirst();
  const expectedUser = row ? row.username : process.env.ADMIN_BASIC_USER?.trim();
  const expectedPassword = row ? row.password : process.env.ADMIN_BASIC_PASS?.trim();
  if (!expectedUser || !expectedPassword || username !== expectedUser) return null;
  if (!(await verifyPassword(password, expectedPassword))) return null;
  return row?.sessionEpoch.getTime() ?? 0;
}

export async function getCurrentSessionEpoch(): Promise<number> {
  const row = await prisma.adminCredential.findFirst({ select: { sessionEpoch: true } });
  return row?.sessionEpoch.getTime() ?? 0;
}
