import "server-only";
import { CRON_GRACE_MS } from "./schedule";
import { readStatus } from "./state";
import { readUsage } from "./traffic";
import type { State, SystemInfo, UsageRow } from "./types";

const hour = 3600_000;
const limit = 5_000_000_000;
export function threshold(bytes: number, max = limit): SystemInfo["alert"] {
  if (bytes >= max) return 100;
  if (bytes >= max * .9) return 90;
  if (bytes >= max * .7) return 70;
  return 0;
}

export function overdue(at: string | undefined, utcHour: number, now: Date) {
  if (!at) return true;
  const start = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), utcHour);
  const due = now.getTime() >= start + CRON_GRACE_MS ? start : start - 24 * hour;
  const seen = Date.parse(at);
  return !Number.isFinite(seen) || seen < due || seen > now.getTime() + 60_000;
}

export async function neonUsage() {
  const id = process.env.NEON_USAGE_PROJECT_ID;
  const token = process.env.NEON_USAGE_API_KEY;
  if (!id || !token || !/^[a-z0-9-]{1,60}$/.test(id)) return null;
  const r = await fetch("https://console.neon.tech/api/v2/projects/" + id, {
    cache: "no-store", redirect: "error", signal: AbortSignal.timeout(5000),
    headers: { Authorization: "Bearer " + token, Accept: "application/json" },
  });
  if (!r.ok) throw new Error("Provider reading unavailable");
  const { project } = await r.json();
  const bytes = project?.data_transfer_bytes;
  if (project?.id !== id || !Number.isSafeInteger(bytes) || bytes < 0) throw new Error("Invalid usage reading");
  return { bytes, max: limit, at: new Date().toISOString(), source: "neon" as const };
}

export function summary(now: Date, state: State | null, rows: UsageRow[] | null,
    usage: SystemInfo["quota"], exhausted: boolean): SystemInfo {
  const iso = now.toISOString();
  const total = rows?.filter(r => r.day.startsWith(iso.slice(0, 7))).reduce((sum, r) => sum + r.bytes, 0);
  const previous = state?.check;
  const recent = previous && previous.providerBytes !== undefined && previous.at.slice(0, 7) === iso.slice(0, 7)
    && now.getTime() - Date.parse(previous.at) < 26 * hour
    ? { bytes: previous.providerBytes, max: limit, at: previous.at, source: "neon" as const } : null;
  const quota = usage ?? recent ?? (total === undefined ? null : { bytes: total, max: limit, at: iso, source: "estimate" as const });
  return {
    ...state, now: iso, stale: overdue(state?.check?.at, 13, now),
    archiveDue: overdue(state?.archive?.synced, 3, now),
    rows, quota, alert: exhausted ? 100 : quota ? threshold(quota.bytes, quota.max) : 0,
    exhausted, monitorUnavailable: state === null,
  };
}

async function collect() {
  let exhausted = false;
  const [state, rows, usage] = await Promise.all([readStatus().catch(() => null), readUsage().catch(e => {
    exhausted = /exceeded (?:the )?quota|transfer allowance|transfer quota/i.test(e?.message ?? "");
    return null;
  }), neonUsage().catch(() => null)]);
  return summary(new Date(), state, rows, usage, exhausted);
}

// No status cache is shared with the public site. Avoid a database or Blob
// read on each year switch. Recompute once UTC billing day changes.
let cached: SystemInfo | undefined;
let pending: Promise<SystemInfo> | undefined;
export function systemStatus() {
  const now = new Date();
  if (cached && cached.now.slice(0, 10) === now.toISOString().slice(0, 10)
      && now.getTime() - Date.parse(cached.now) < 300_000) return Promise.resolve(cached);
  return pending ??= collect().then(value => cached = value).finally(() => { pending = undefined; });
}
