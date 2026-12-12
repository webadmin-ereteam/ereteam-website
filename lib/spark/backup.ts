import "server-only";
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { gunzipSync, gzipSync } from "node:zlib";
import { get, put } from "@vercel/blob";
import { privateBlobForUpdate } from "@/lib/private-blob";
import { reportDateKey } from "./time";
import type { SparkSnapshot, SparkReports } from "./types";

// A single, authenticated rolling copy. The key is production-only and is
// independent of the store's credentials. No public URLs or permanent annual files.
const path = "spark/v1/latest.bin";
const maxBytes = 12 * 1024 * 1024;
export const backupEnabled = () => Boolean(process.env.SPARK_BACKUP_KEY);

function backupKey() {
  const key = process.env.SPARK_BACKUP_KEY;
  if (!key || !/^[a-f0-9]{64}$/i.test(key)) throw new Error("Spark backup key unavailable");
  return Buffer.from(key, "hex");
}

function validSnapshot(s: SparkSnapshot) {
  return s?.sourceState?.hubspot?.ok === true && s.data?.monthlyPerformance?.length === 12 &&
    Array.isArray(s.data.hygiene) && Array.isArray(s.data.revenueBreakdowns) &&
    [s.data.ytdInvoice, s.data.openOrders, s.data.pipeline, s.data.target].every(Number.isFinite);
}

function validate(report: SparkReports) {
  const { current, planning, history } = report;
  const date = reportDateKey(new Date(current.data.generatedAt));
  const year = Number(date.slice(0, 4));
  const seen = new Set<number>();
  if (!Number.isInteger(year) || !Array.isArray(history) || current.data.reportDate !== date ||
      planning.data.reportDate !== `${year + 1}-01-01` ||
      ![current, planning, ...history].every(s => validSnapshot(s) && s.data.generatedAt === current.data.generatedAt)) {
    throw new Error("Invalid Spark backup");
  }
  for (const snapshot of history) {
    const y = Number(snapshot.data.reportDate.slice(0, 4));
    if (seen.has(y) || !Number.isInteger(y) || y < 2000 || y >= year || snapshot.data.reportDate !== `${y}-12-31`) {
      throw new Error("Invalid Spark historical report");
    }
    seen.add(y);
  }
}

function seal(report: SparkReports) {
  const nonce = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", backupKey(), nonce);
  cipher.setAAD(Buffer.from(path));
  const payload = gzipSync(JSON.stringify(report));
  return Buffer.concat([nonce, cipher.update(payload), cipher.final(), cipher.getAuthTag()]);
}

export async function readBackup(forUpdate = false) {
  const file = forUpdate ? await privateBlobForUpdate(path, 12_000) : await get(path, { access: "private", useCache: false, abortSignal: AbortSignal.timeout(12_000) });
  if (!file) return null;
  if (file.statusCode !== 200 || file.blob.size > maxBytes) throw new Error("Invalid Spark object");
  const bytes = Buffer.from(await new Response(file.stream).arrayBuffer());
  const cipher = createDecipheriv("aes-256-gcm", backupKey(), bytes.subarray(0, 12));
  cipher.setAAD(Buffer.from(path));
  cipher.setAuthTag(bytes.subarray(-16));
  const payload = Buffer.concat([cipher.update(bytes.subarray(12, -16)), cipher.final()]);
  const report: SparkReports = JSON.parse(gunzipSync(payload, { maxOutputLength: 64 * 1024 * 1024 }).toString());
  validate(report);
  return { report, etag: file.blob.etag, forUpdate };
}

export async function saveBackup(report: SparkReports, prior?: Awaited<ReturnType<typeof readBackup>>) {
  validate(report);
  const newerOrEqual = (existing: SparkReports) =>
    existing.current.data.generatedAt >= report.current.data.generatedAt;
  const bytes = seal(report);
  if (bytes.length > maxBytes) throw new Error("Spark backup too large");
  for (let attempt = 0; attempt < 2; attempt++) {
    const previous = attempt === 0 && (prior === null || prior?.forUpdate) ? prior : await readBackup(true);
    if (previous && newerOrEqual(previous.report)) return previous.report;
    if (previous && !previous.etag) throw new Error("Spark backup version unavailable");
    try {
      await put(path, bytes, {
        access: "private", addRandomSuffix: false, contentType: "application/octet-stream",
        ...(previous ? { allowOverwrite: true, ifMatch: previous.etag } : { allowOverwrite: false }),
        abortSignal: AbortSignal.timeout(15_000),
      });
    } catch (error) {
      console.warn("Spark backup write failed", {
        attempt, updating: !!previous, reason: error instanceof Error ? error.constructor.name : "unknown",
      });
      // A delayed response or competing writer can still have committed. Re-read before retrying.
    }
    const verified = await readBackup();
    if (verified && newerOrEqual(verified.report)) return verified.report;
    console.warn("Spark backup verification pending", { attempt, stored: !!verified });
  }
  throw new Error("Spark backup could not be verified");
}
