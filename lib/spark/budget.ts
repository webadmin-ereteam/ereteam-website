import type { SparkSnapshot } from "./types";
import { istanbulParts } from "./time";

function targetValue(name: string) {
  const raw = process.env[name];
  if (!raw) throw new Error(`${name} tanımlı değil`);
  const value = Number(raw.replaceAll(",", "").trim());
  if (!Number.isFinite(value) || value < 0) throw new Error(`${name} geçerli bir tutar değil`);
  return value;
}

export async function fetchAnnualTarget(year: number) {
  if (process.env[`SPARK_ANNUAL_TARGET_${year}`] !== undefined) return targetValue(`SPARK_ANNUAL_TARGET_${year}`);
  return targetValue(`SPARK_LICENSE_TARGET_${year}`) + targetValue(`SPARK_SERVICE_TARGET_${year}`);
}


// Explicit company targets are configuration, not CRM data. Apply outside the
// snapshot cache so a deployment updates target-derived figures without a sync.
export function applyAnnualTarget(snapshot: SparkSnapshot, now = new Date()): SparkSnapshot {
  const year = Number(snapshot.data.reportDate.slice(0, 4));
  const key = `SPARK_ANNUAL_TARGET_${year}`;
  if (year < istanbulParts(now).year || process.env[key] === undefined) return snapshot;
  try {
    return { ...snapshot, data: { ...snapshot.data, target: targetValue(key) }, sourceState: { ...snapshot.sourceState, budget: { ok: true } } };
  } catch (error) {
    return { ...snapshot, data: { ...snapshot.data, target: 0 }, sourceState: { ...snapshot.sourceState, budget: { ok: false, message: error instanceof Error ? error.message : "Hedef okunamadı" } } };
  }
}
