import { Prisma } from "@/lib/generated/prisma/client";
import { prisma } from "@/lib/presales/db";
import { revalidateTag, unstable_cache } from "next/cache";
import { randomUUID } from "node:crypto";
import { collectSparkCurrentAndPlanning } from "./collector";
import { istanbulParts } from "./time";
import type { SparkSnapshot } from "./types";

const CURRENT_SNAPSHOT_ID = "current";
const SNAPSHOT_TAG = "spark-dashboard-snapshot";
const SNAPSHOT_WRITE_LOCK = 20260919;

function parseSnapshot(payload: unknown): SparkSnapshot {
  if (!payload || typeof payload !== "object" || !("data" in payload)) {
    throw new Error("Spark snapshot geçersiz.");
  }
  const snapshot = payload as SparkSnapshot;
  if (!snapshot.data?.generatedAt) throw new Error("Spark snapshot tarihi eksik.");
  return snapshot;
}

const snapshotYear = (snapshot: SparkSnapshot) => Number(snapshot.data.reportDate?.slice(0, 4));
const annualSnapshotId = (year: number) => `year:${year}`;

const readSparkSnapshot = unstable_cache(async (id: string) => {
  const snapshot = await prisma.sparkDashboardSnapshot.findUnique({
    where: { id },
    select: { payload: true },
  });
  if (!snapshot) throw new Error("Spark snapshot henüz oluşturulmadı.");
  const parsed = parseSnapshot(snapshot.payload);
  if (id.startsWith("year:") && annualSnapshotId(snapshotYear(parsed)) !== id) {
    throw new Error("Spark yıllık snapshot kaydı geçersiz.");
  }
  return parsed;
}, ["spark-dashboard-snapshot-v2"], { tags: [SNAPSHOT_TAG], revalidate: false });

// Keep report JSON on the database server when populating the year selector.
export async function readSparkIndex() {
  const rows = await prisma.$queryRaw<{ id: string; date: string | null }[]>`
    SELECT "id", "payload" #>> '{data,reportDate}' AS "date"
    FROM "SparkDashboardSnapshot"
    WHERE ("id" = 'current' OR "id" LIKE 'year:%')
      AND jsonb_typeof("payload" #> '{data,generatedAt}') = 'string'
      AND ("payload" #>> '{data,generatedAt}') <> ''
  `;
  const years = new Set<number>();
  let currentYear: number | null = null;
  for (const { id, date } of rows) {
    if (!date || !/^20\d{2}-\d{2}-\d{2}$/.test(date)) continue;
    const year = Number(date.slice(0, 4));
    if (id !== CURRENT_SNAPSHOT_ID && id !== annualSnapshotId(year)) continue;
    if (id === CURRENT_SNAPSHOT_ID) currentYear = year;
    years.add(year);
  }
  return { currentYear, availableYears: [...years].sort((a, b) => a - b) };
}

const cachedSparkIndex = unstable_cache(readSparkIndex, ["spark-year-index-v2"], {
  tags: [SNAPSHOT_TAG], revalidate: false,
});

export async function getSparkReport(requestedYear?: number, now = new Date()) {
  const { currentYear, availableYears } = await cachedSparkIndex();
  const liveYear = istanbulParts(now).year;
  const year = requestedYear ?? liveYear;
  if (!availableYears.includes(year)) return null;
  const snapshot = await readSparkSnapshot(year === currentYear ? CURRENT_SNAPSHOT_ID : annualSnapshotId(year));
  if (snapshotYear(snapshot) !== year) throw new Error("Spark rapor yılı değişti.");
  return { snapshot, availableYears, liveYear, year };
}

export async function getSparkData(year?: number) {
  if (year == null) return readSparkSnapshot(CURRENT_SNAPSHOT_ID);
  if (!Number.isInteger(year) || year < 2000 || year > 2100) throw new Error("Geçersiz rapor yılı.");
  try {
    return await readSparkSnapshot(annualSnapshotId(year));
  } catch (error) {
    const current = await readSparkSnapshot(CURRENT_SNAPSHOT_ID);
    if (snapshotYear(current) === year) return current;
    throw error;
  }
}

const REFRESH_LEASE_SECONDS = 10 * 60;

async function acquireRefreshLease() {
  const token = randomUUID();
  const rows = await prisma.$queryRaw<Array<{ id: string }>>`
    INSERT INTO "SparkDashboardSnapshot" ("id", "payload", "generatedAt", "updatedAt")
    VALUES ('refresh-lease', jsonb_build_object('token', ${token}::text), now(), now())
    ON CONFLICT ("id") DO UPDATE SET "payload" = EXCLUDED."payload", "generatedAt" = now(), "updatedAt" = now()
    WHERE "SparkDashboardSnapshot"."generatedAt" < now() - make_interval(secs => ${REFRESH_LEASE_SECONDS})
    RETURNING "id"`;
  return rows.length > 0 ? token : null;
}

async function releaseRefreshLease(token: string) {
  await prisma.$executeRaw`
    DELETE FROM "SparkDashboardSnapshot"
    WHERE "id" = 'refresh-lease' AND "payload"->>'token' = ${token}::text`;
}

export async function refreshSparkData() {
  const leaseToken = await acquireRefreshLease();
  if (!leaseToken) {
    throw new Error("Spark veri yenilemesi zaten sürüyor; birkaç dakika sonra tekrar deneyin.");
  }
  try {
    const snapshots = await collectSparkCurrentAndPlanning();
    const snapshot = snapshots.current;
    const generatedAt = new Date(snapshot.data.generatedAt);
    const saved = await prisma.$transaction(async (transaction) => {
      await transaction.$queryRaw`SELECT pg_advisory_xact_lock(${SNAPSHOT_WRITE_LOCK})::text AS locked`;
      const current = await transaction.sparkDashboardSnapshot.findUnique({
        where: { id: CURRENT_SNAPSHOT_ID },
        select: { generatedAt: true },
      });
      if (current && current.generatedAt >= generatedAt) return false;

      const currentPayload = snapshot as unknown as Prisma.InputJsonValue;
      await transaction.sparkDashboardSnapshot.upsert({
        select: { id: true },
        where: { id: CURRENT_SNAPSHOT_ID },
        create: { id: CURRENT_SNAPSHOT_ID, payload: currentPayload, generatedAt },
        update: { payload: currentPayload, generatedAt },
      });

      for (const annualSnapshot of [snapshots.current, snapshots.planning]) {
        const year = snapshotYear(annualSnapshot);
        if (!Number.isInteger(year)) throw new Error("Spark rapor yılı belirlenemedi.");
        const annualId = annualSnapshotId(year);
        const annualGeneratedAt = new Date(annualSnapshot.data.generatedAt);
        const annual = await transaction.sparkDashboardSnapshot.findUnique({
          where: { id: annualId },
          select: { generatedAt: true },
        });
        if (!annual || annual.generatedAt < annualGeneratedAt) {
          const annualPayload = annualSnapshot as unknown as Prisma.InputJsonValue;
          await transaction.sparkDashboardSnapshot.upsert({
            select: { id: true },
            where: { id: annualId },
            create: { id: annualId, payload: annualPayload, generatedAt: annualGeneratedAt },
            update: { payload: annualPayload, generatedAt: annualGeneratedAt },
          });
        }
      }
      return true;
    });
    revalidateTag(SNAPSHOT_TAG, { expire: 0 });
    if (saved) return snapshot;
    // Only a superseding refresh requires reading the persisted winner.
    const stored = await prisma.sparkDashboardSnapshot.findUnique({
      where: { id: CURRENT_SNAPSHOT_ID },
      select: { payload: true },
    });
    if (!stored) throw new Error("Güncel rapor bulunamadı.");
    return parseSnapshot(stored.payload);
  } finally {
    await releaseRefreshLease(leaseToken);
  }
}
