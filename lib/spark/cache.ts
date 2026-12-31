import { measured } from "@/lib/operations/traffic";
import { Prisma } from "@/lib/generated/prisma/client";
import { prisma } from "@/lib/server/db";
import { revalidateTag, unstable_cache } from "next/cache";
import { randomUUID } from "node:crypto";
import { collectSparkReports } from "./collector";
import { istanbulParts } from "./time";
import { applyAnnualTarget } from "./budget";
import { backupEnabled, readBackup, saveBackup } from "./backup";
import type { SparkReports, SparkSnapshot } from "./types";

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
  const snapshot = await measured("spark", prisma.sparkDashboardSnapshot.findUnique({
    where: { id },
    select: { payload: true },
  }));
  if (!snapshot) throw new Error("Spark snapshot henüz oluşturulmadı.");
  const parsed = parseSnapshot(snapshot.payload);
  if (id.startsWith("year:") && annualSnapshotId(snapshotYear(parsed)) !== id) {
    throw new Error("Spark yıllık snapshot kaydı geçersiz.");
  }
  return parsed;
}, ["spark-dashboard-snapshot-v2"], { tags: [SNAPSHOT_TAG], revalidate: false });

// Keep report JSON on the database server when populating the year selector.
export async function readSparkIndex() {
  const rows = await measured("spark", prisma.$queryRaw<{ id: string; date: string | null }[]>`
    SELECT "id", "payload" #>> '{data,reportDate}' AS "date"
    FROM "SparkDashboardSnapshot"
    WHERE ("id" = 'current' OR "id" LIKE 'year:%')
      AND jsonb_typeof("payload" #> '{data,generatedAt}') = 'string'
      AND ("payload" #>> '{data,generatedAt}') <> ''
  `);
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
  return { snapshot: applyAnnualTarget(snapshot, now), availableYears, liveYear, year };
}

export async function getSparkData(year?: number) {
  if (year == null) return applyAnnualTarget(await readSparkSnapshot(CURRENT_SNAPSHOT_ID));
  if (!Number.isInteger(year) || year < 2000 || year > 2100) throw new Error("Geçersiz rapor yılı.");
  try {
    return applyAnnualTarget(await readSparkSnapshot(annualSnapshotId(year)));
  } catch (error) {
    const current = await readSparkSnapshot(CURRENT_SNAPSHOT_ID);
    if (snapshotYear(current) === year) return applyAnnualTarget(current);
    throw error;
  }
}

const REFRESH_LEASE_SECONDS = 10 * 60;

async function acquireRefreshLease() {
  const token = randomUUID();
  const rows = await measured("refresh", prisma.$queryRaw<Array<{ id: string }>>`
    INSERT INTO "SparkDashboardSnapshot" ("id", "payload", "generatedAt", "updatedAt")
    VALUES ('refresh-lease', jsonb_build_object('token', ${token}::text), now(), now())
    ON CONFLICT ("id") DO UPDATE SET "payload" = EXCLUDED."payload", "generatedAt" = now(), "updatedAt" = now()
    WHERE "SparkDashboardSnapshot"."generatedAt" < now() - make_interval(secs => ${REFRESH_LEASE_SECONDS})
    RETURNING "id"`);
  return rows.length > 0 ? token : null;
}

async function releaseRefreshLease(token: string) {
  await measured("refresh", prisma.$executeRaw`
    DELETE FROM "SparkDashboardSnapshot"
    WHERE "id" = 'refresh-lease' AND "payload"->>'token' = ${token}::text`);
}

// One lock and a single transaction for manual refresh, cron and recovery.
// At a year boundary an older backup can restore historical aliases only.
export async function persistSparkReport(report: SparkReports, liveYear: number, verify = false) {
  const year = snapshotYear(report.current);
  if (!Number.isInteger(year) || year > liveYear || snapshotYear(report.planning) !== year + 1) {
    throw new Error("Spark rapor yılı geçersiz.");
  }
  const entries: Array<[string, SparkSnapshot]> = [];
  if (year === liveYear) entries.push([CURRENT_SNAPSHOT_ID, report.current]);
  for (const s of [report.current, report.planning, ...report.history]) {
    const y = snapshotYear(s);
    if (year === liveYear || y < liveYear) entries.push([annualSnapshotId(y), s]);
  }

  const saved = await prisma.$transaction(async (tx) => {
    await measured("refresh", tx.$queryRaw`SELECT pg_advisory_xact_lock(${SNAPSHOT_WRITE_LOCK})::text AS locked`);
    let changed = false;
    for (const [id, snapshot] of entries) {
      const generatedAt = new Date(snapshot.data.generatedAt);
      const stored = await measured("refresh", tx.sparkDashboardSnapshot.findUnique({ where: { id }, select: { generatedAt: true } }));
      if (stored && stored.generatedAt >= generatedAt) {
        if (id === CURRENT_SNAPSHOT_ID && !verify) return false;
        continue;
      }
      const payload = snapshot as unknown as Prisma.InputJsonValue;
      await measured("refresh", tx.sparkDashboardSnapshot.upsert({
        select: { id: true }, where: { id }, create: { id, payload, generatedAt }, update: { payload, generatedAt },
      }));
      changed = true;
    }
    return changed;
  }, { timeout: 15_000 });
  if (saved) revalidateTag(SNAPSHOT_TAG, { expire: 0 });
  if (verify) {
    const rows = await measured("refresh", prisma.sparkDashboardSnapshot.findMany({
      where: { id: { in: entries.map(([id]) => id) } }, select: { id: true, generatedAt: true },
    }));
    for (const [id, snapshot] of entries) {
      if (!rows.some(r => r.id === id && r.generatedAt >= new Date(snapshot.data.generatedAt))) {
        throw new Error("Spark kayıt doğrulaması başarısız.");
      }
    }
  }
  return saved;
}

export async function getBackupReports() {
  if (!backupEnabled()) return null;
  const stored = await readBackup();
  if (!stored) return null;
  const { current, planning, history } = stored.report;
  const reports = [current, planning, ...history];
  const availableYears = reports.map(snapshotYear).sort((a, b) => a - b);
  return {
    forYear(year: number) {
      const snapshot = reports.find(s => snapshotYear(s) === year);
      return snapshot ? { snapshot: applyAnnualTarget(snapshot), availableYears } : null;
    },
  };
}

export async function getBackupReport(year: number) {
  const stored = await getBackupReports();
  return stored?.forYear(year) ?? null;
}

async function refresh() {
  const enabled = backupEnabled();
  const lease = await acquireRefreshLease().catch(error => {
    if (!enabled) throw error;
    return undefined;
  });
  if (lease === null) throw new Error("Spark veri yenilemesi zaten sürüyor; birkaç dakika sonra tekrar deneyin.");
  try {
    const now = new Date();
    const liveYear = istanbulParts(now).year;
    const previous = enabled ? await readBackup(true).catch(() => {
      console.warn("Spark backup read unavailable");
      return undefined;
    }) : null;
    const known = new Set<number>();
    if (previous) {
      const { current, history } = previous.report;
      for (const snapshot of [current, ...history]) known.add(snapshotYear(snapshot));
    }
    if (lease && enabled) {
      const index = await readSparkIndex().catch(() => null);
      for (const year of index?.availableYears ?? []) known.add(year);
    }
    let reports: SparkReports;
    try {
      reports = await collectSparkReports(now, [...known]);
    } catch (error) {
      // A fresh full sync normally supersedes the backup. Restore it independently
      // if HubSpot is unavailable when PostgreSQL recovers.
      if (lease && previous) await persistSparkReport(previous.report, liveYear, true);
      throw error;
    }
    const backup = enabled ? await saveBackup(reports, previous).catch(error => {
      console.error("Spark private backup not verified", {
        reason: error instanceof Error ? error.constructor.name : "unknown",
      });
      return null;
    }) : null;
    const winner = backup ?? reports;
    if (!lease && !backup) throw new Error("Spark raporu kaydedilemedi.");
    let database = false;
    let snapshot = winner.current;
    if (lease) {
      try {
        const saved = await persistSparkReport(winner, liveYear, enabled);
        database = true;
        if (!saved && !enabled) {
          const stored = await measured("refresh", prisma.sparkDashboardSnapshot.findUnique({
            where: { id: CURRENT_SNAPSHOT_ID }, select: { payload: true },
          }));
          if (!stored) throw new Error("Güncel rapor bulunamadı.");
          snapshot = parseSnapshot(stored.payload);
        }
      } catch (error) {
        if (!backup) throw error;
        console.warn("Spark database synchronization pending");
      }
    }
    if (backup && !database) revalidateTag(SNAPSHOT_TAG, { expire: 0 });
    return { snapshot, database, backup: !!backup };
  } finally {
    if (lease) await releaseRefreshLease(lease).catch(() => console.warn("Spark lease awaiting expiry"));
  }
}

export async function refreshSparkData() {
  return (await refresh()).snapshot;
}

export async function runSparkSchedule() {
  const { snapshot, database, backup } = await refresh();
  return { generatedAt: snapshot.data.generatedAt, sources: snapshot.sourceState, database, backup };
}
