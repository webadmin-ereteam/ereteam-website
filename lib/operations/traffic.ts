import "server-only";
import { after } from "next/server";
import { Pool } from "pg";
import { AsyncLocalStorage } from "node:async_hooks";
import type { Area, UsageRow } from "./types";

const area = new AsyncLocalStorage<Area>();
export const fromArea = <T>(name: Area, task: () => T) => area.run(name, task);

// Use the website's small pool. There is no new connection on an unsuccessful
// application query. Only successful returned data counts toward the estimate.
const store = globalThis as unknown as { websiteArticlePool?: Pool };
export function websiteDatabase() {
  if (!process.env.DATABASE_URL) return undefined;
  return store.websiteArticlePool ??= new Pool({ connectionString: process.env.DATABASE_URL,
    max: 2, connectionTimeoutMillis: 5000, query_timeout: 5000, statement_timeout: 5000, idleTimeoutMillis: 10000 });
}

const schema = `CREATE TABLE IF NOT EXISTS "SiteTransferDaily" (
  day date NOT NULL, area varchar(16) NOT NULL, queries bigint NOT NULL,
  bytes bigint NOT NULL, PRIMARY KEY(day, area))`;
let preparing: Promise<void> | undefined;
async function database() {
  const pg = websiteDatabase();
  if (!pg) throw new Error("Usage store unavailable");
  // Bootstrap on first use after an outage. Avoid DDL on warm workers.
  preparing ??= pg.query('SELECT 1 FROM "SiteTransferDaily" LIMIT 0').then(() => {}).catch(async e => {
    if (e.code !== "42P01") throw e;
    try { await pg.query(schema); } catch (err) {
      if ((err as {code?: string}).code !== "23505") throw err;
    }
  });
  try { await preparing; } catch (e) { preparing = undefined; throw e; }
  return pg;
}

export async function addUsage(rows: UsageRow[]) {
  if (!rows.length) return;
  const pg = await database();
  await pg.query(`INSERT INTO "SiteTransferDaily" (day, area, queries, bytes)
    SELECT day, area, sum(queries), sum(bytes)
    FROM jsonb_to_recordset($1) AS t(day date, area text, queries bigint, bytes bigint)
    GROUP BY day, area ORDER BY day, area
    ON CONFLICT(day, area) DO UPDATE SET
      queries="SiteTransferDaily".queries+excluded.queries, bytes="SiteTransferDaily".bytes+excluded.bytes`,
    [JSON.stringify(rows)]);
}
export async function readUsage(now = new Date(), prune = false): Promise<UsageRow[]> {
  const pg = await database();
  const today = now.toISOString().slice(0, 10);
  if (prune) await pg.query('DELETE FROM "SiteTransferDaily" WHERE day < $1::date - 62', [today]);
  return (await pg.query<UsageRow>(`SELECT to_char(day, 'YYYY-MM-DD') AS day, area,
      queries::float8 AS queries, bytes::float8 AS bytes FROM "SiteTransferDaily"
    WHERE day BETWEEN least(date_trunc('month', $1::date)::date, $1::date - 6) AND $1::date
    ORDER BY day DESC, area`, [today])).rows;
}

const pending = new Map<string, UsageRow>();
function schedule(row: UsageRow) {
  const key = row.day + row.area;
  const current = pending.get(key);
  if (current) { current.bytes += row.bytes; current.queries += row.queries; return; }
  if (!pending.size) {
    after(async () => {
      const batch = [...pending.values()];
      pending.clear();
      await addUsage(batch).catch(() => console.warn("Daily database usage aggregation failed"));
    });
  }
  pending.set(key, row);
}

export function estimate(value: unknown) {
  if (value == null) return 0;
  return Buffer.byteLength(JSON.stringify(value, (_, entry) => typeof entry === "bigint" ? String(entry) : entry));
}

// Do not count cached results, HubSpot requests, uploaded payloads, or telemetry
// queries. This measures decoded results, not PostgreSQL protocol/TLS overhead.
export async function measured<T>(fallback: Area, promise: PromiseLike<T>) {
  const result = await promise;
  if (process.env.VERCEL_ENV === "production" && process.env.NEXT_PHASE !== "phase-production-build") {
    try {
      schedule({ day: new Date().toISOString().slice(0, 10), area: area.getStore() ?? fallback,
        queries: 1, bytes: estimate(result) });
    } catch { console.warn("Database usage observation unavailable"); }
  }
  return result;
}
